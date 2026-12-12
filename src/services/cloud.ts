import { Capacitor } from "@capacitor/core";
import { createClient, FunctionsHttpError, type Session } from "@supabase/supabase-js";
import { SUPABASE } from "../config";
import type { Call, Segment } from "../core/types";
import { Recorder } from "../native/plugins";
import { readFileBlob } from "./storage";

type Progress = (stage: string, pct: number) => void;

// Capacitor's patched fetch routes through native HTTP, which mangles binary bodies; use the WebView's own.
const webFetch: typeof fetch = (globalThis as { CapacitorWebFetch?: typeof fetch }).CapacitorWebFetch ?? fetch.bind(globalThis);

const supabase = createClient(SUPABASE.url, SUPABASE.key, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "screening-desk:auth" },
  global: { fetch: webFetch },
});

const MIME: Record<string, string> = { m4a: "audio/mp4", mp4: "audio/mp4", mp3: "audio/mpeg", ogg: "audio/ogg", opus: "audio/ogg", webm: "audio/webm", flac: "audio/flac", wav: "audio/wav" };

/** Each phone signs in anonymously once; its recordings live in a folder only it can read. */
async function session(): Promise<Session> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: signed, error } = await supabase.auth.signInAnonymously();
  if (error || !signed.session) throw new Error(`Could not connect to the cloud: ${error?.message ?? "no session"}`);
  return signed.session;
}

async function errorText(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => undefined);
    if (body?.error) return String(body.error);
  }
  return error instanceof Error ? error.message : String(error);
}

/** The transcribe function also saves its result; if the request dropped, the row may still arrive. */
async function pull(userId: string, callId: string, waitMs: number): Promise<Segment[] | undefined> {
  const until = Date.now() + waitMs;
  while (Date.now() < until) {
    const { data } = await supabase.from("transcripts").select("status, segments, error").eq("user_id", userId).eq("call_id", callId).maybeSingle();
    if (data?.status === "done") return data.segments as Segment[];
    if (data?.status === "error") throw new Error(data.error ?? "Cloud transcription failed.");
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  return undefined;
}

/** Upload the call recording to Supabase Storage, transcribe it there with Groq Whisper, pull back the segments. */
export async function cloudTranscribe(call: Call, language: string, onProgress: Progress): Promise<Segment[]> {
  const { user } = await session();
  onProgress("upload", 5);
  // Android shrinks WAV/AMR to AAC first; iPhone recordings are already compressed.
  const { path } = Capacitor.getPlatform() === "android" ? await Recorder.compress({ path: call.recordingFile! }) : { path: call.recordingFile! };
  const ext = path.split(".").pop()!.toLowerCase();
  const blob = await readFileBlob(path, MIME[ext] ?? "application/octet-stream");
  const key = `${user.id}/${call.id}.${ext}`;
  onProgress("upload", 30);
  const { error: uploadError } = await supabase.storage.from("recordings").upload(key, blob, { upsert: true, contentType: blob.type });
  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);
  onProgress("cloud", 60);
  const { data, error } = await supabase.functions.invoke<{ segments: Segment[] }>("transcribe", { body: { callId: call.id, path: key, language } });
  if (data?.segments) {
    onProgress("cloud", 100);
    return data.segments;
  }
  const message = await errorText(error);
  // A dropped connection can still leave a finished transcript behind; give it a moment before failing.
  if (!(error instanceof FunctionsHttpError)) {
    const segments = await pull(user.id, call.id, 45_000);
    if (segments) return segments;
  }
  throw new Error(`Cloud transcription failed: ${message}`);
}
