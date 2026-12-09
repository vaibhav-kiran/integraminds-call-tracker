// Transcribes one uploaded call recording with Groq Whisper and stores the result in public.transcripts.
// Body: { callId: string, path: string, language?: "en" | "hi" | "auto" }. Caller must be signed in;
// the recording must sit in the caller's own folder ("<user id>/...").
import { createClient } from "npm:@supabase/supabase-js@2";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_LIMIT = 25 * 1024 * 1024;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

async function groq(file: Blob, name: string, language: string) {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) throw new Error("GROQ_API_KEY is not set on the server.");
  for (let attempt = 0; ; attempt++) {
    const form = new FormData();
    form.append("file", file, name);
    form.append("model", "whisper-large-v3");
    form.append("response_format", "verbose_json");
    form.append("temperature", "0");
    if (language !== "auto") form.append("language", language);
    const res = await fetch(GROQ_URL, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
    if (res.ok) {
      type Seg = { start: number; end: number; text: string; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number };
      const out = (await res.json()) as { segments?: Seg[] };
      // Whisper invents text over silence; its own confidence numbers flag those segments.
      const hallucinated = (s: Seg) =>
        ((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -0.7) || (s.compression_ratio ?? 0) > 2.4;
      return (out.segments ?? [])
        .filter((s) => !hallucinated(s))
        .map(({ start, end, text }) => ({ start, end, text: text.trim() }))
        .filter((s) => s.text);
    }
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= 3) throw new Error(`Groq ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const wait = Number(res.headers.get("retry-after")) || 2 ** attempt * 2;
    await new Promise((ok) => setTimeout(ok, Math.min(wait, 20) * 1000));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = auth.user;
  if (!user) return json({ error: "Not signed in." }, 401);

  let body: { callId?: string; path?: string; language?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }
  const { callId, path } = body;
  const language = ["en", "hi", "auto"].includes(body.language ?? "") ? body.language! : "en";
  if (!callId || !path) return json({ error: "callId and path are required." }, 400);
  if (!path.startsWith(`${user.id}/`) || path.includes("..")) return json({ error: "Not your recording." }, 403);

  const row = { user_id: user.id, call_id: callId, path, language, updated_at: new Date().toISOString() };
  await admin.from("transcripts").upsert({ ...row, status: "pending", segments: null, error: null });

  try {
    const { data: file, error } = await admin.storage.from("recordings").download(path);
    if (error || !file) throw new Error(`Recording not found in storage (${error?.message ?? "empty"}).`);
    if (file.size > GROQ_LIMIT) throw new Error(`Recording is ${(file.size / 1048576).toFixed(1)} MB; the limit is 25 MB.`);
    const segments = await groq(file, path.split("/").pop()!, language);
    await admin.from("transcripts").upsert({ ...row, status: "done", segments, error: null, updated_at: new Date().toISOString() });
    return json({ segments });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("transcripts").upsert({ ...row, status: "error", error: message, updated_at: new Date().toISOString() });
    return json({ error: message }, 502);
  }
});
