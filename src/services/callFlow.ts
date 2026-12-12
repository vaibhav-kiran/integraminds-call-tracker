import { NOT_CONNECTED_NOTE, SCORING } from "../config";
import { extractAnswers } from "../core/extract/answers";
import { cleanTranscript } from "../core/extract/clean";
import { mergeForm, prefillFromResume, setAuto } from "../core/extract/form";
import { experienceYears } from "../core/extract/normalise";
import { rank } from "../core/rank/rank";
import { jdAlignment } from "../core/score/alignment";
import { completeness } from "../core/score/completeness";
import { fluency } from "../core/score/fluency";
import { overall, screeningComment, suggestStatus } from "../core/score/overall";
import type { Call, Candidate, FieldKey, Status } from "../core/types";
import { db, latestEvaluation, newId } from "../db";
import { isIOS, phone, recorder, transcribe, type Progress } from "../native";
import { getSettings, recordsInApp, saveSettings } from "./settings";
import { getCaller } from "./user";

async function setStatus(candidateId: string, status: Status) {
  const c = await db.candidates.get(candidateId);
  if (c && !c.statusLocked) await db.candidates.update(candidateId, { status });
}

export async function startCall(candidate: Candidate): Promise<string> {
  const settings = getSettings();
  const id = newId();
  const startedAt = Date.now();
  const inApp = !isIOS && recordsInApp(settings);
  // Recording starts before the number is dialled, so nothing at the start of the call is lost.
  const recordingStartedAt = inApp ? await recorder.start(id) : undefined;
  await db.calls.add({ id, candidateId: candidate.id, calledBy: getCaller(), startedAt, recordingStartedAt, durationS: 0, markers: [], notes: "" });
  await setStatus(candidate.id, "calling");
  if (settings.recorderFolder && !inApp) await recorder.remind(true);
  try {
    await phone.dial(candidate.phone, inApp && settings.speaker);
  } catch (e) {
    if (inApp) await recorder.stop(id).catch(() => undefined);
    await recorder.remind(false);
    await db.calls.delete(id);
    await db.candidates.update(candidate.id, { status: candidate.status });
    throw e;
  }
  return id;
}

export async function mark(callId: string, field: FieldKey) {
  const call = await db.calls.get(callId);
  if (call) await db.calls.update(callId, { markers: [...call.markers, { field, at: Date.now() }] });
}

export async function endCall(callId: string): Promise<Call> {
  const settings = getSettings();
  const call = (await db.calls.get(callId))!;
  const candidate = (await db.candidates.get(call.candidateId))!;
  const endedAt = Date.now();
  await recorder.remind(false);
  const inApp = call.recordingStartedAt !== undefined;
  const mic = inApp ? await recorder.stop(callId) : undefined;
  // Saved straight away so retrying End call never loses the in-app recording.
  const micPath = mic?.path ?? (inApp ? call.recordingFile : undefined);
  if (micPath) await db.calls.update(callId, { recordingFile: micPath });
  const durationS = await phone.outcome(candidate.phone, call.startedAt);
  const connected = durationS >= SCORING.minConnectedSeconds;
  const connectedAt = connected ? endedAt - durationS * 1000 : undefined;
  // Android handed the app silence for most of the live call: nothing worth transcribing.
  const micSilent = connected && !!mic?.path && mic.silentS >= durationS * 0.6;
  const update: Partial<Call> = { durationS, outcome: connected ? "connected" : "not_connected", connectedAt, recordingFile: undefined, audioBlocked: undefined };

  if (connected) {
    // The phone's own recorder hears both sides directly, so it wins whenever it has a file for this call.
    const found = settings.recorderFolder
      ? await recorder.find(callId, settings, call.startedAt, Date.now()).catch(() => ({ path: undefined, startedAt: undefined }))
      : {};
    if (found.path) Object.assign(update, { recordingFile: found.path, recordingStartedAt: found.startedAt ?? connectedAt });
    else if (micPath && !micSilent) update.recordingFile = micPath;
    else if (micSilent) update.audioBlocked = true;
    if (mic?.path) saveSettings({ appAudioBlocked: micSilent });
  }

  await db.calls.update(callId, update);
  if (!connected) await recordNotConnected(candidate, callId);
  else if (!update.recordingFile) await setStatus(candidate.id, "on_hold");
  return { ...call, ...update };
}

async function recordNotConnected(candidate: Candidate, callId: string) {
  const prev = await latestEvaluation(candidate.id);
  if (prev?.overall !== undefined) return setStatus(candidate.id, "on_hold");
  const form = setAuto(mergeForm(prev?.form, prefillFromResume(candidate), {}, {}), "screeningComments", NOT_CONNECTED_NOTE);
  await db.evaluations.add({ id: newId(), candidateId: candidate.id, callId, createdAt: Date.now(), form, suggestedStatus: "on_hold" });
  await setStatus(candidate.id, "on_hold");
  await rerank(candidate.jobId);
}

export async function attachRecording(callId: string, path: string) {
  const call = (await db.calls.get(callId))!;
  await db.calls.update(callId, { recordingFile: path, recordingStartedAt: call.recordingStartedAt ?? call.connectedAt });
}

export async function processCall(callId: string, onProgress: Progress) {
  const settings = getSettings();
  const call = (await db.calls.get(callId))!;
  if (!call.recordingFile) throw new Error("No recording attached to this call.");
  try {
    const segments = cleanTranscript(await transcribe(call, settings, settings.questions, onProgress));
    await db.calls.update(callId, { transcript: { segments } });
    await evaluate(callId);
  } catch (e) {
    await setStatus(call.candidateId, "on_hold");
    throw e;
  }
}

export async function evaluate(callId: string, rerankAfter = true) {
  const { questions } = getSettings();
  const call = (await db.calls.get(callId))!;
  const candidate = (await db.candidates.get(call.candidateId))!;
  const job = (await db.jobs.get(candidate.jobId))!;
  const segments = call.transcript?.segments ?? [];
  const audioStart = call.recordingStartedAt ?? call.connectedAt ?? call.startedAt;

  const answers = extractAnswers(segments, call.markers, audioStart, questions);
  const prev = await latestEvaluation(candidate.id);
  let form = mergeForm(prev?.form, prefillFromResume(candidate), answers.values, answers.raw);

  const years = experienceYears(form.values.totalExp) ?? candidate.profile.years;
  const spoken = answers.candidateSegments.map((s) => s.text).join(" ");
  const f = fluency(answers.candidateSegments);
  const j = jdAlignment(job, `${candidate.resumeText}\n${spoken}`, years);
  const c = completeness(answers.values, questions);
  const score = overall(f, j, c);
  const suggested = suggestStatus(score);
  form = setAuto(form, "screeningComments", [screeningComment(f, j, c), call.notes].filter(Boolean).join(" "));

  await db.evaluations.add({
    id: newId(), candidateId: candidate.id, callId, createdAt: Date.now(), form,
    fluency: f ?? { value: 0, reason: "Not enough candidate speech to measure fluency." },
    jdAlignment: j, completeness: c, overall: score, suggestedStatus: suggested,
  });
  await setStatus(candidate.id, suggested);
  if (rerankAfter) await rerank(job.id);
}

export async function rerank(jobId: string) {
  const candidates = await db.candidates.where("jobId").equals(jobId).toArray();
  const latest = (await Promise.all(candidates.map((c) => latestEvaluation(c.id)))).filter((e) => e !== undefined);
  const ranked = rank(latest.map((e) => ({ id: e.id, overall: e.overall })));
  await db.transaction("rw", db.evaluations, () =>
    Promise.all(ranked.map((r) => db.evaluations.update(r.id, { rankInJob: r.rank }))),
  );
}
