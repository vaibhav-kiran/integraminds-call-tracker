import { useLiveQuery } from "dexie-react-hooks";
import { Check, Copy, Mail, Paperclip, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { mergeForm, editField, prefillFromResume } from "../../core/extract/form";
import { buildNote } from "../../core/note";
import { FIELDS, type Call, type Candidate, type Evaluation, type FieldKey, type Status } from "../../core/types";
import { db, latestEvaluation, newId } from "../../db";
import { ensurePermissions, isIOS } from "../../native";
import { attachRecording, startCall } from "../../services/callFlow";
import { runProcessing, useProcessing } from "../../services/processing";
import { getSettings, recordsInApp, useSettings } from "../../services/settings";
import { fileUrl, saveFile } from "../../services/storage";
import { Button } from "../components/Button";
import { Card, Section } from "../components/Card";
import { explainOnce } from "../components/Explain";
import { Header } from "../components/Header";
import { ErrorNotice, errorText } from "../components/Notice";
import { ScoreRing } from "../components/ScoreRing";
import { STATUS_LABEL } from "../components/StatusChip";
import { go } from "../router";

const STAGE_LABEL: Record<string, string> = {
  start: "Preparing", download: "Downloading speech model", decode: "Reading audio", transcribe: "Transcribing on the phone", upload: "Uploading recording", cloud: "Transcribing in the cloud",
  fallback: "No cloud connection, transcribing on the phone",
};

export function CandidateScreen({ candidateId }: { candidateId: string }) {
  const data = useLiveQuery(async () => {
    const c = await db.candidates.get(candidateId);
    if (!c) return null;
    const [job, e, calls] = await Promise.all([
      db.jobs.get(c.jobId),
      latestEvaluation(c.id),
      db.calls.where("candidateId").equals(c.id).reverse().sortBy("startedAt"),
    ]);
    return { c, job: job!, e, call: calls[0] };
  }, [candidateId]);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);

  if (data === undefined) return <Header back="/" />;
  if (data === null) return <Header back="/" title="Candidate not found" />;
  const { c, job, e, call } = data;

  const form = e?.form ?? mergeForm(undefined, prefillFromResume(c), {}, {});

  const call_ = async () => {
    if (starting) return;
    setError(undefined);
    setStarting(true);
    try {
      if (!c.phone) throw new Error("This candidate has no phone number. Add one in the form first.");
      const inApp = recordsInApp(getSettings());
      if (!(await explainOnce("call")) || !(await ensurePermissions("call"))) throw new Error("Phone and call log permission are needed to call.");
      if (inApp && (!(await explainOnce("record")) || !(await ensurePermissions("record")))) throw new Error("Microphone permission is needed to record the call.");
      const callId = await startCall(c);
      go(`/call/${callId}`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setStarting(false);
    }
  };

  const copy = async () => {
    await pendingSave;
    const [fresh, latest] = await Promise.all([db.candidates.get(c.id), latestEvaluation(c.id)]);
    const values = latest?.form.values ?? form.values;
    await navigator.clipboard.writeText(buildNote(job.domainTag, values, fresh?.status ?? c.status));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <Header back={`/job/${c.jobId}`} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 pb-36">
        <Card className="space-y-3">
          <p className="eyebrow">{job.domainTag}</p>
          <h1 className="text-2xl">{c.name}</h1>
          <div className="flex flex-col gap-1 text-sm">
            {c.phone && <a href={`tel:${c.phone}`} className="inline-flex min-h-11 items-center gap-2"><Phone className="size-4" />{c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`} className="inline-flex min-h-11 items-center gap-2 break-all"><Mail className="size-4" />{c.email}</a>}
          </div>
          <label className="flex items-center gap-3 text-sm">
            <span className="font-medium">Status</span>
            <select
              className="field w-auto flex-1"
              value={c.status}
              onChange={(ev) => db.candidates.update(c.id, { status: ev.target.value as Status, statusLocked: true })}
            >
              {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          </label>
          {c.statusLocked && <p className="text-xs text-muted">Set by you. Calls will not change it.</p>}
        </Card>

        {error && <ErrorNotice message={error} onRetry={call_} />}

        <Section index="01" eyebrow="Profile" title="Description">
          <textarea
            aria-label="Description"
            className="field min-h-24"
            defaultValue={c.summary}
            key={c.summary}
            onBlur={(ev) => ev.target.value !== c.summary && db.candidates.update(c.id, { summary: ev.target.value })}
            placeholder="No details found in the resume."
          />
        </Section>

        {call && <CallResult call={call} e={e} />}

        <Section index={call ? "03" : "02"} eyebrow="Screening" title="Screening form">
          <Card className="space-y-4">
            {FIELDS.map(([key, label]) => (
              <FormField key={key} field={key} label={label} value={form.values[key] ?? ""} raw={form.raw[key]} edited={form.edited.includes(key)} onSave={(v) => saveField(c, key, v)} />
            ))}
          </Card>
        </Section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-3">
          <Button size="lg" className="flex-1" onClick={call_} disabled={starting}>
            <Phone className="size-5" /> Call
          </Button>
          <Button size="lg" variant="secondary" onClick={copy}>
            {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? "Copied" : "Copy note"}
          </Button>
        </div>
      </div>
    </>
  );
}

let pendingSave: Promise<unknown> = Promise.resolve();

function saveField(c: Candidate, key: FieldKey, value: string) {
  pendingSave = writeField(c, key, value);
  return pendingSave;
}

async function writeField(c: Candidate, key: FieldKey, value: string) {
  const e = await latestEvaluation(c.id);
  if (e) return db.evaluations.update(e.id, { form: editField(e.form, key, value) });
  const form = editField(mergeForm(undefined, prefillFromResume(c), {}, {}), key, value);
  await db.evaluations.add({ id: newId(), candidateId: c.id, createdAt: Date.now(), form });
}

function FormField({ field, label, value, raw, edited, onSave }: { field: string; label: string; value: string; raw?: string; edited: boolean; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);
  const multiline = field === "screeningComments" || field === "reasonForChange";
  const props = {
    id: `f-${field}`,
    className: "field",
    value: draft,
    onChange: (ev: { target: { value: string } }) => {
      setDraft(ev.target.value);
      setDirty(true);
    },
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false);
      if (dirty && draft !== value) onSave(draft);
      setDirty(false);
    },
  };
  return (
    <div className="space-y-1.5">
      <label htmlFor={props.id} className="flex items-center justify-between text-sm font-medium">
        {label}
        {edited && <span className="text-xs font-normal text-muted">Edited</span>}
      </label>
      {multiline ? <textarea {...props} className="field min-h-20" /> : <input {...props} />}
      {raw && raw !== value && (
        <div className="flex items-start gap-2 rounded-xl bg-soft px-3 py-2 text-xs">
          <span className="flex-1 text-muted">Heard: “{raw}”</span>
          <button type="button" className="-my-2 -mr-2 min-h-11 shrink-0 px-2 font-medium underline" onClick={() => onSave(raw)}>Use</button>
        </div>
      )}
    </div>
  );
}

function CallResult({ call, e }: { call: Call; e?: Evaluation }) {
  const settings = useSettings();
  const job = useProcessing(call.id);
  const [src, setSrc] = useState<string>();
  const [attachError, setAttachError] = useState<string>();
  useEffect(() => {
    if (call.recordingFile) fileUrl(call.recordingFile, call.recordingFile.endsWith(".wav") ? "audio/wav" : "audio/mp4").then(setSrc, () => setSrc(undefined));
  }, [call.recordingFile]);

  const scored = e && e.callId === call.id && e.overall !== undefined ? e : undefined;
  const needsProcessing = call.outcome === "connected" && call.recordingFile && !call.transcript;

  return (
    <Section index="02" eyebrow="Last call" title="Call result">
      <Card className="space-y-4">
        <p className="text-sm text-muted">
          {new Date(call.startedAt).toLocaleString()} · {call.outcome === "not_connected" ? "Not connected" : call.outcome === "connected" ? `${Math.floor(call.durationS / 60)}m ${call.durationS % 60}s` : "In progress"}
          {" · "}
          <span className="font-medium text-ink">Called by {call.calledBy?.name ?? "unknown (before sign-in)"}</span>
        </p>
        {src && <audio controls src={src} className="w-full" aria-label="Call recording" />}
        {call.outcome === "connected" && !call.recordingFile && (
          <div className="space-y-2">
            <p className="text-sm">
              {call.audioBlocked
                ? "This phone blocks apps from recording calls, so the app heard only silence. Turn on call recording in your phone's dialer and choose its folder in Settings › Recording. From then on, tap Record on the call screen and the app picks the file up after each call."
                : isIOS
                  ? "iPhone doesn't let apps record calls. Attach the recording of this call (for example from Voice Memos or Files) and the app transcribes and scores it."
                  : settings.recorderFolder
                  ? `No recording for this call was found in ${settings.recorderFolder.name}. Did you tap Record on the call screen? You can also attach the file below.`
                  : "No recording was found for this call."}
            </p>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-5 text-sm font-medium hover:bg-soft">
              <Paperclip className="size-4" /> Attach recording
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={async (ev) => {
                  const file = ev.target.files?.[0];
                  if (!file) return;
                  try {
                    const path = await saveFile(`recordings/${call.id}-${file.name}`, file);
                    await attachRecording(call.id, path);
                    void runProcessing(call.id);
                  } catch (err) {
                    setAttachError(errorText(err));
                  }
                }}
              />
            </label>
            {attachError && <ErrorNotice message={attachError} />}
          </div>
        )}
        {job && !job.error && (
          <div role="status" className="space-y-2">
            <p className="text-sm">{STAGE_LABEL[job.stage] ?? job.stage}… {Math.round(job.pct)}%</p>
            <div className="h-2 overflow-hidden rounded-full bg-soft">
              <div className="bg-accent h-full transition-all" style={{ width: `${job.pct}%` }} />
            </div>
          </div>
        )}
        {job?.error && <ErrorNotice message={job.error} onRetry={() => void runProcessing(call.id)} />}
        {needsProcessing && !job && <Button variant="secondary" onClick={() => void runProcessing(call.id)}>Transcribe and score</Button>}
        {call.recordingFile && call.transcript && !job && (
          <Button variant="ghost" onClick={() => void runProcessing(call.id)}>Transcribe again</Button>
        )}
        {scored && (
          <>
            <div className="flex justify-around">
              <ScoreRing value={scored.fluency?.value} label="Fluency" />
              <ScoreRing value={scored.jdAlignment?.value} label="JD fit" />
              <ScoreRing value={scored.completeness?.value} label="Complete" />
              <ScoreRing value={scored.overall} label="Overall" />
            </div>
            <ul className="space-y-1 text-sm">
              <li><span className="font-medium">Fluency:</span> <span className="text-muted">{scored.fluency?.reason}</span></li>
              <li><span className="font-medium">JD fit:</span> <span className="text-muted">{scored.jdAlignment?.reason}</span></li>
              <li><span className="font-medium">Completeness:</span> <span className="text-muted">{scored.completeness?.reason}</span></li>
            </ul>
            <p className="text-sm">Suggested: <span className="font-medium">{STATUS_LABEL[scored.suggestedStatus!]}</span>{scored.rankInJob && ` · Rank #${scored.rankInJob}`}</p>
          </>
        )}
        {call.transcript && (
          <details className="rounded-2xl bg-soft p-3 text-sm">
            <summary className="-my-1.5 flex min-h-11 cursor-pointer items-center font-medium">Transcript</summary>
            <ul className="mt-2 space-y-1">
              {call.transcript.segments.map((s, i) => (
                <li key={i}><span className="text-xs text-muted tabular-nums">{fmtTime(s.start)}</span> {s.text}</li>
              ))}
            </ul>
          </details>
        )}
      </Card>
    </Section>
  );
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
