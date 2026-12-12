import { Capacitor } from "@capacitor/core";
import type { Call as CallRecord, Question, Segment } from "../core/types";
import type { Settings } from "../services/settings";
import { cloudTranscribe } from "../services/cloud";
import { FAKE_NO_RECORDING_KEY, FAKE_SECONDS_KEY, FAKE_SILENT_KEY, fakeRecording, fakeTranscript } from "./fakes";
import { Call, Recorder, Whisper } from "./plugins";

/** True in the Android app, where the Call, Recorder and Whisper plugins exist. */
export const isNative = Capacitor.getPlatform() === "android";
/** The iPhone app: calls go through the iPhone dialer, recordings are attached by hand, transcription runs in the cloud. */
export const isIOS = Capacitor.getPlatform() === "ios";

export interface PermissionStatus {
  calls: boolean;
  microphone: boolean;
  notifications: boolean;
}

export async function permissionStatus(): Promise<PermissionStatus> {
  if (!isNative) return { calls: true, microphone: true, notifications: true };
  const [c, r] = await Promise.all([Call.checkPermissions(), Recorder.checkPermissions()]);
  return { calls: c.call === "granted" && c.callLog === "granted" && c.phoneState === "granted", microphone: r.microphone === "granted", notifications: r.notifications === "granted" };
}

export async function ensurePermissions(need: "call" | "record"): Promise<boolean> {
  if (!isNative) return true;
  if (need === "call") {
    const r = await Call.requestPermissions({ permissions: ["call", "callLog", "phoneState", "endCall"] });
    return r.call === "granted" && r.callLog === "granted" && r.phoneState === "granted";
  }
  const r = await Recorder.requestPermissions({ permissions: ["microphone", "notifications"] });
  return r.microphone === "granted";
}

let fakeDialedAt = 0;

export const phone = {
  async dial(number: string, speaker: boolean) {
    if (isNative) return Call.dial({ number, speaker });
    fakeDialedAt = Date.now();
    if (isIOS) window.location.href = `tel:${number.replace(/[^\d+]/g, "")}`;
  },
  async outcome(number: string, since: number): Promise<number> {
    // iOS has no call log for apps: the call lasted until the recruiter tapped End call.
    if (isIOS) return Math.round((Date.now() - fakeDialedAt) / 1000);
    if (!isNative) {
      const forced = localStorage.getItem(FAKE_SECONDS_KEY);
      return forced ? Number(forced) : Math.max(120, Math.round((Date.now() - fakeDialedAt) / 1000));
    }
    // End call may be tapped while the phone call is still live; Android writes the call log only after hang-up.
    for (let waited = 0; waited < 180 && (await Call.callState()).state !== "idle"; waited++) await new Promise((ok) => setTimeout(ok, 1000));
    for (let attempt = 0; attempt < 15; attempt++) {
      const r = await Call.lastOutgoing({ number, since });
      if (r.found) return r.durationS ?? 0;
      await new Promise((ok) => setTimeout(ok, 1000));
    }
    return 0;
  },
  /** Ends the live call. Returns false when Android refuses (then the user hangs up on the phone). */
  async hangUp() {
    if (isIOS) return false;
    if (!isNative) return true;
    return (await Call.hangUp().catch(() => ({ ended: false }))).ended;
  },
  async isIdle() {
    return isNative ? (await Call.callState()).state === "idle" : false;
  },
};

export const recorder = {
  async start(callId: string) {
    if (!isNative) return Date.now();
    return (await Recorder.start({ path: `recordings/${callId}.wav` })).startedAt;
  },
  async stop(callId: string): Promise<{ path?: string; silentS: number }> {
    if (!isNative) return { path: localStorage.getItem(FAKE_NO_RECORDING_KEY) ? undefined : await fakeRecording(callId), silentS: Number(localStorage.getItem(FAKE_SILENT_KEY) ?? 0) };
    const r = await Recorder.stop();
    return { path: r.path, silentS: r.silentS ?? 0 };
  },
  callAudioAccess: async () => (isNative ? (await Recorder.callAudioAccess()).enabled : false),
  openCallAudioSettings: () => Recorder.openCallAudioSettings(),
  openAppInfo: () => Recorder.openAppInfo(),
  async remind(show: boolean) {
    if (isNative) await Recorder.remind({ show }).catch(() => undefined);
  },
  pickFolder: () => Recorder.pickFolder(),
  async find(callId: string, settings: Settings, since: number, until: number) {
    if (!isNative) return localStorage.getItem(FAKE_NO_RECORDING_KEY) ? {} : { path: await fakeRecording(callId), startedAt: since };
    if (!settings.recorderFolder) return {};
    return Recorder.findRecording({ folder: settings.recorderFolder.uri, since, until, path: `recordings/${callId}` });
  },
};

export type Progress = (stage: string, pct: number) => void;

export async function transcribe(call: CallRecord, settings: Settings, questions: Question[], onProgress: Progress): Promise<Segment[]> {
  if (isIOS) return cloudTranscribe(call, settings.language, onProgress);
  if (!isNative) return fakeTranscript(call, questions);
  if (settings.engine === "cloud") {
    try {
      return await cloudTranscribe(call, settings.language, onProgress);
    } catch (e) {
      // No signal or the cloud is down: the base model inside the app still gets the job done.
      console.warn("Cloud transcription failed, using on-device model", e);
      onProgress("fallback", 0);
    }
  }
  const handle = await Whisper.addListener("progress", (e) => onProgress(e.stage, e.pct));
  try {
    if (!(await Whisper.hasModel({ model: settings.model })).present) await Whisper.downloadModel({ model: settings.model });
    return (await Whisper.transcribe({ path: call.recordingFile!, model: settings.model, language: settings.language })).segments;
  } finally {
    await handle.remove();
  }
}

export async function downloadModel(model: string, onProgress: Progress) {
  if (!isNative) return;
  const handle = await Whisper.addListener("progress", (e) => onProgress(e.stage, e.pct));
  try {
    await Whisper.downloadModel({ model });
  } finally {
    await handle.remove();
  }
}
