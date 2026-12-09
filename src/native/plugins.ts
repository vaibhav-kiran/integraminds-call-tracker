import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

type PermissionState = "granted" | "denied" | "prompt" | "prompt-with-rationale";
type Perms<K extends string> = Record<K, PermissionState>;

interface CallPlugin {
  dial(o: { number: string; speaker: boolean }): Promise<void>;
  lastOutgoing(o: { number: string; since: number }): Promise<{ found: boolean; date?: number; durationS?: number }>;
  callState(): Promise<{ state: "idle" | "ringing" | "offhook" }>;
  hangUp(): Promise<{ ended: boolean }>;
  requestPermissions(o: { permissions: ("call" | "callLog" | "phoneState" | "endCall")[] }): Promise<Perms<"call" | "callLog" | "phoneState" | "endCall">>;
  checkPermissions(): Promise<Perms<"call" | "callLog" | "phoneState" | "endCall">>;
}

interface RecorderPlugin {
  start(o: { path: string }): Promise<{ startedAt: number }>;
  stop(): Promise<{ path?: string; silentS?: number; source?: string }>;
  callAudioAccess(): Promise<{ enabled: boolean }>;
  compress(o: { path: string }): Promise<{ path: string }>;
  remind(o: { show: boolean; title?: string; text?: string }): Promise<void>;
  openCallAudioSettings(): Promise<void>;
  openAppInfo(): Promise<void>;
  pickFolder(): Promise<{ uri: string; name: string }>;
  findRecording(o: { folder: string; since: number; until: number; path: string }): Promise<{ path?: string; startedAt?: number }>;
  requestPermissions(o: { permissions: ("microphone" | "notifications")[] }): Promise<Perms<"microphone" | "notifications">>;
  checkPermissions(): Promise<Perms<"microphone" | "notifications">>;
}

interface WhisperPlugin {
  hasModel(o: { model: string }): Promise<{ present: boolean }>;
  downloadModel(o: { model: string }): Promise<void>;
  transcribe(o: { path: string; model: string; language: string }): Promise<{ segments: { start: number; end: number; text: string }[] }>;
  addListener(event: "progress", cb: (e: { stage: "download" | "decode" | "transcribe"; pct: number }) => void): Promise<PluginListenerHandle>;
}

export const Call = registerPlugin<CallPlugin>("Call");
export const Recorder = registerPlugin<RecorderPlugin>("Recorder");
export const Whisper = registerPlugin<WhisperPlugin>("Whisper");
