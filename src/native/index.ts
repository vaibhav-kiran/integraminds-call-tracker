import { Capacitor } from "@capacitor/core";
import type { Call as CallRecord, Question, Segment } from "../core/types";
import type { Settings } from "../services/settings";
import { readFileBlob } from "../services/storage";
import { FAKE_NO_RECORDING_KEY, FAKE_SECONDS_KEY, FAKE_SILENT_KEY, fakeRecording, fakeTranscript } from "./fakes";
import { Call, Recorder, Whisper } from "./plugins";

export const isNative = Capacitor.isNativePlatform();

export async function ensurePermissions(need: "call" | "record"): Promise<boolean> {
  if (!isNative) return true;
  if (need === "call") {
    const r = await Call.requestPermissions({ permissions: ["call", "callLog", "phoneState"] });
    return r.call === "granted" && r.callLog === "granted";
  }
  const r = await Recorder.requestPermissions({ permissions: ["microphone", "notifications"] });
  return r.microphone === "granted";
}

let fakeDialedAt = 0;

export const phone = {
  async dial(number: string, speaker: boolean) {
    if (isNative) return Call.dial({ number, speaker });
    fakeDialedAt = Date.now();
  },
  async outcome(number: string, since: number): Promise<number> {
    if (!isNative) {
      const forced = localStorage.getItem(FAKE_SECONDS_KEY);
      return forced ? Number(forced) : Math.max(120, Math.round((Date.now() - fakeDialedAt) / 1000));
    }
    for (let attempt = 0; attempt < 6; attempt++) {
      const r = await Call.lastOutgoing({ number, since });
      if (r.found) return r.durationS ?? 0;
      await new Promise((ok) => setTimeout(ok, 1000));
    }
    return 0;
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
  pickFolder: () => Recorder.pickFolder(),
  async find(callId: string, settings: Settings, since: number, until: number) {
    if (!isNative) return localStorage.getItem(FAKE_NO_RECORDING_KEY) ? {} : { path: await fakeRecording(callId), startedAt: since };
    if (!settings.recorderFolder) return {};
    return Recorder.findRecording({ folder: settings.recorderFolder.uri, since, until, path: `recordings/${callId}` });
  },
};

export type Progress = (stage: string, pct: number) => void;

export async function transcribe(call: CallRecord, settings: Settings, questions: Question[], onProgress: Progress): Promise<Segment[]> {
  if (!isNative && settings.engine !== "groq") return fakeTranscript(call, questions);
  if (settings.engine === "groq") return groq(call.recordingFile!, settings, onProgress);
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

async function groq(path: string, settings: Settings, onProgress: Progress): Promise<Segment[]> {
  if (!settings.groqKey) throw new Error("Add a Groq API key in Settings, or switch to on-device transcription.");
  onProgress("upload", 0);
  const form = new FormData();
  form.append("file", await readFileBlob(path, path.endsWith(".wav") ? "audio/wav" : "audio/mp4"), path.split("/").pop());
  form.append("model", "whisper-large-v3");
  form.append("response_format", "verbose_json");
  if (settings.language !== "auto") form.append("language", settings.language);
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${settings.groqKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Groq transcription failed (${res.status}).`);
  const json = (await res.json()) as { segments: Segment[] };
  onProgress("upload", 100);
  return json.segments.map(({ start, end, text }) => ({ start, end, text: text.trim() }));
}
