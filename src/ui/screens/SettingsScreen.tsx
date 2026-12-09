import { Download, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { DEFAULT_QUESTIONS, WHISPER_MODELS } from "../../config";
import { FIELDS, type FieldKey } from "../../core/types";
import { downloadModel, isNative, recorder } from "../../native";
import { db } from "../../db";
import { exportJson, exportRankedCsv, importJson } from "../../services/backup";
import { saveSettings, useSettings } from "../../services/settings";
import { exportFile } from "../../services/storage";
import { Button } from "../components/Button";
import { Card, Section } from "../components/Card";
import { Header } from "../components/Header";
import { ErrorNotice, errorText } from "../components/Notice";
import { cn } from "../cn";
import { go } from "../router";

const LABEL = Object.fromEntries(FIELDS) as Record<FieldKey, string>;

const RECORDER_HELP: [string, string][] = [
  ["Google Phone (Pixel, Motorola, Nokia)", "Phone app › ⋮ › Settings › Call recording › Always record numbers not in contacts. Files: Recordings/Call recordings (or the Phone app's own storage)."],
  ["Samsung", "Phone app › ⋮ › Settings › Record calls › Auto record calls. Files: Recordings/Call."],
  ["Xiaomi / Redmi / POCO", "Phone app › Settings › Call recording › Record calls automatically. Files: MIUI/sound_recorder/call_rec."],
  ["Oppo / Realme", "Phone app › ⋮ › Settings › Call recording › Auto record. Files: Music/Recordings/Call Recordings."],
  ["Vivo", "Phone app › Settings › Call recording (leave auto record off, tap Record during the call). Files: Recordings/Call or Record/Call."],
  ["OnePlus", "Phone app › ⋮ › Settings › Call recording › Auto record calls. Files: Recordings/Call Recordings (or Music/Recordings)."],
];

function CallAudioCard() {
  const [enabled, setEnabled] = useState<boolean>();
  useEffect(() => {
    const check = () => void recorder.callAudioAccess().then(setEnabled, () => setEnabled(false));
    check();
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  return (
    <Card className="space-y-3">
      <p className="text-sm">
        Call audio access: <span className="font-medium">{enabled === undefined ? "Checking…" : enabled ? "On" : "Off"}</span>
      </p>
      <p className="text-sm text-muted">
        Most phones give apps silence once a call connects. Turning this on lets Screening Desk keep recording the calls you start from the app. It records nothing else and never reads your screen.
      </p>
      {!enabled && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Tap <span className="font-medium">Turn on</span>, open <span className="font-medium">Installed apps</span> (or Downloaded apps), choose <span className="font-medium">Screening Desk call audio</span> and switch it on.</li>
            <li>If the switch is greyed out: tap <span className="font-medium">App info</span> › ⋮ (top right) › <span className="font-medium">Allow restricted settings</span>, then try again.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!isNative} onClick={() => void recorder.openCallAudioSettings()}>Turn on</Button>
            <Button variant="ghost" disabled={!isNative} onClick={() => void recorder.openAppInfo()}>App info</Button>
          </div>
          {!isNative && <p className="text-xs text-muted">Works in the Android app.</p>}
        </>
      )}
    </Card>
  );
}

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="space-y-2">
      {options.map(([v, label, hint]) => (
        <label key={v} className={cn("flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3", value === v ? "border-ink" : "border-line")}>
          <input type="radio" name={name} className="mt-1 size-4 accent-[#0c1f1b]" checked={value === v} onChange={() => onChange(v)} />
          <span className="text-sm">
            <span className="block font-medium">{label}</span>
            {hint && <span className="block text-muted">{hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export function SettingsScreen() {
  const s = useSettings();
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const [progress, setProgress] = useState<number>();
  const unused = FIELDS.map(([k]) => k).filter((k) => !["name", "contact", "email", "screeningComments"].includes(k) && !s.questions.some((q) => q.field === k));

  const run = async (fn: () => Promise<string | void>) => {
    setError(undefined);
    setMessage(undefined);
    try {
      const msg = await fn();
      if (msg) setMessage(msg);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <Header back="/" title="Settings" />
      <main className="mx-auto max-w-2xl space-y-8 px-4 pb-24">
        {error && <ErrorNotice message={error} />}
        {message && <p role="status" className="rounded-2xl bg-soft p-3 text-sm">{message}</p>}

        <Section index="01" eyebrow="Recording" title="How calls are recorded">
          <Card className="space-y-3">
            <p className="text-sm">
              {s.appAudioBlocked
                ? "This phone blocks apps from recording calls (the app heard only silence). Use your phone's own call recorder below; the app picks its file up after each call."
                : "Recording starts the moment you tap Call and covers only calls you start from this app. If you set up your phone's own recorder below, the app uses that file instead, because it hears both sides directly."}
            </p>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-4 accent-[#0c1f1b]" checked={s.speaker} onChange={(e) => saveSettings({ speaker: e.target.checked })} />
              Put app calls on speaker (needed for in-app recording to hear the candidate)
            </label>
            {s.appAudioBlocked && (
              <Button variant="ghost" onClick={() => run(async () => (saveSettings({ appAudioBlocked: false }), "The next call will try in-app recording again."))}>
                Try in-app recording again
              </Button>
            )}
          </Card>
          {!s.appAudioBlocked && <CallAudioCard />}
          <Button variant="ghost" onClick={() => go("/setup")}>Run phone setup again</Button>
          <Card className="space-y-3">
            <p className="font-medium">Phone's own call recorder</p>
            <p className="text-sm">Folder: <span className="font-medium">{s.recorderFolder?.name ?? "Not chosen"}</span></p>
            <p className="text-sm text-muted">
              Leave auto-record off and tap <span className="font-medium">Record</span> on the call screen for screening calls only. {s.appAudioBlocked ? "You'll get a reminder each time you call from the app." : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={!isNative} onClick={() => run(async () => saveSettings({ recorderFolder: await recorder.pickFolder() }))}>
                {s.recorderFolder ? "Change folder" : "Choose folder"}
              </Button>
              {s.recorderFolder && <Button variant="ghost" onClick={() => saveSettings({ recorderFolder: undefined })}>Remove</Button>}
            </div>
            {!isNative && <p className="text-xs text-muted">Folder picking works in the Android app.</p>}
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">Where to find call recording</summary>
              <dl className="space-y-2">
                {RECORDER_HELP.map(([brand, how]) => (
                  <div key={brand}>
                    <dt className="font-medium">{brand}</dt>
                    <dd className="text-muted">{how}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </Card>
        </Section>

        <Section index="02" eyebrow="Transcription" title="Speech to text">
          <Choice
            name="Transcription engine"
            value={s.engine}
            onChange={(v) => saveSettings({ engine: v })}
            options={[
              ["cloud", "Cloud (recommended)", "Uploads the recording to your Supabase project and transcribes it with Whisper large. Most accurate, fast on any phone. Falls back to the phone when offline."],
              ["whisper", "On this phone only", "Private and offline. Uses the base model built into the app."],
            ]}
          />
          {s.engine === "whisper" ? (
            <Card className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Model size</span>
                <select className="field" value={s.model} onChange={(e) => saveSettings({ model: e.target.value as typeof s.model })}>
                  {Object.entries(WHISPER_MODELS).map(([k, v]) => <option key={k} value={k}>{k} · {v.bundled ? "built in" : `${v.mb} MB download`}</option>)}
                </select>
              </label>
              {WHISPER_MODELS[s.model].bundled ? (
                <p className="text-xs text-muted">Built into the app. Transcription works offline from the first call.</p>
              ) : (<>
              <Button variant="secondary" disabled={!isNative || progress !== undefined} onClick={() => run(async () => {
                setProgress(0);
                try {
                  await downloadModel(s.model, (_, pct) => setProgress(pct));
                } finally {
                  setProgress(undefined);
                }
                return "Model ready. Transcription now works offline.";
              })}>
                <Download className="size-4" /> {progress !== undefined ? `Downloading… ${Math.round(progress)}%` : "Download model now"}
              </Button>
              <p className="text-xs text-muted">The model downloads once, on first use if you skip this.</p>
              </>)}
            </Card>
          ) : (
            <p className="text-xs text-muted">With no signal, the built-in model transcribes on the phone instead.</p>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Language</span>
            <select className="field" value={s.language} onChange={(e) => saveSettings({ language: e.target.value as typeof s.language })}>
              <option value="en">English (best for Hindi-English calls too)</option>
              <option value="auto">Auto-detect</option>
              <option value="hi">Hindi</option>
            </select>
            <span className="block text-xs text-muted">Auto-detect and Hindi can return Hindi or Urdu script, which the form rules cannot read.</span>
          </label>
        </Section>

        <Section index="03" eyebrow="Call script" title="Screening questions" action={<Button variant="ghost" onClick={() => saveSettings({ questions: DEFAULT_QUESTIONS })}>Reset</Button>}>
          <Card className="space-y-3">
            {s.questions.map((q, i) => (
              <div key={q.field} className="flex items-end gap-2">
                <label className="flex-1 space-y-1">
                  <span className="text-xs text-muted">{LABEL[q.field]}</span>
                  <input className="field" value={q.text} onChange={(e) => saveSettings({ questions: s.questions.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
                </label>
                <Button variant="ghost" size="icon" aria-label={`Remove ${LABEL[q.field]} question`} onClick={() => saveSettings({ questions: s.questions.filter((_, j) => j !== i) })}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
            {unused.length > 0 && (
              <label className="flex items-center gap-2">
                <Plus className="size-4 text-muted" />
                <select className="field" value="" aria-label="Add a question" onChange={(e) => saveSettings({ questions: [...s.questions, DEFAULT_QUESTIONS.find((q) => q.field === e.target.value)!] })}>
                  <option value="">Add a question…</option>
                  {unused.map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
                </select>
              </label>
            )}
          </Card>
        </Section>

        <Section index="04" eyebrow="Backup" title="Export and import">
          <Card className="space-y-3">
            <p className="text-sm text-muted">Clearing app data deletes everything. Export regularly. Recordings and resume files are not included.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => run(async () => {
                const stamp = new Date().toISOString().slice(0, 10);
                const a = await exportFile(`screening-desk-${stamp}.json`, await exportJson(), "application/json");
                const b = await exportFile(`screening-desk-ranked-${stamp}.csv`, await exportRankedCsv(), "text/csv");
                return a ? `Saved to ${a} and ${b}` : "Backup downloaded.";
              })}>
                <Download className="size-4" /> Export
              </Button>
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-card px-5 text-sm font-medium hover:bg-soft">
                <Upload className="size-4" /> Import
                <input type="file" accept="application/json,.json" className="sr-only" aria-label="Import backup" onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void run(async () => {
                    if ((await db.jobs.count()) > 0 && !confirm("Importing replaces matching jobs and candidates with the copies in the backup. Continue?")) return;
                    return `Imported ${await importJson(await file.text())} jobs.`;
                  });
                }} />
              </label>
            </div>
          </Card>
        </Section>
      </main>
    </>
  );
}
