import { useLiveQuery } from "dexie-react-hooks";
import { MapPin, Upload, UserPlus } from "lucide-react";
import { useState } from "react";
import type { Status } from "../../core/types";
import { db } from "../../db";
import { evaluate, rerank } from "../../services/callFlow";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Header } from "../components/Header";
import { ErrorNotice, errorText } from "../components/Notice";
import { STATUS_LABEL, StatusChip } from "../components/StatusChip";
import { cn } from "../cn";
import { useJobCandidates } from "../useJobCandidates";
import { JobForm } from "./JobForm";
import { AddCandidateDialog } from "./AddCandidateDialog";
import { UploadDialog } from "./UploadDialog";

const TABS = ["Candidates", "Ranking", "Criteria"] as const;

export function JobScreen({ jobId }: { jobId: string }) {
  const job = useLiveQuery(() => db.jobs.get(jobId), [jobId]);
  const rows = useJobCandidates(jobId);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Candidates");
  const [filter, setFilter] = useState<Status | "all">("all");
  const [uploading, setUploading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  if (job === undefined) return <Header back="/" />;
  if (!job) return <Header back="/" title="Job not found" />;

  const visible = rows?.filter(({ c }) => filter === "all" || c.status === filter) ?? [];
  const ranked = [...(rows ?? [])].sort((a, b) => (a.e?.rankInJob ?? 1e9) - (b.e?.rankInJob ?? 1e9));

  return (
    <>
      <Header back="/" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pb-24">
        <div>
          <p className="eyebrow">{job.domainTag}</p>
          <h1 className="text-2xl">{job.title}</h1>
        </div>
        <div role="tablist" className="flex gap-1 rounded-full border border-line bg-card p-1">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("min-h-11 flex-1 rounded-full text-sm font-medium", tab === t ? "bg-ink text-on-ink" : "text-muted")}>
              {t}
            </button>
          ))}
        </div>

        {tab === "Candidates" && (
          <section className="space-y-3" role="tabpanel">
            <div className="flex items-center gap-2">
              <select aria-label="Filter by status" className="field w-auto flex-1" value={filter} onChange={(e) => setFilter(e.target.value as Status | "all")}>
                <option value="all">All statuses</option>
                {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
              <Button variant="secondary" aria-label="Add manually" onClick={() => setAdding(true)}>
                <UserPlus className="size-4" /> Add
              </Button>
              <Button onClick={() => setUploading(true)}>
                <Upload className="size-4" /> Upload
              </Button>
            </div>
            {rows?.length === 0 && <Card className="text-center text-sm text-muted">No candidates yet. Upload CSV, Excel, PDF or Word resumes, or add one manually.</Card>}
            <ul className="space-y-2">
              {visible.map(({ c, e, call }) => (
                <li key={c.id}>
                  <a href={`#/candidate/${c.id}`} className="block rounded-3xl">
                    <Card className="flex items-center gap-3 p-4">
                      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-soft font-display text-sm font-semibold" aria-label={e?.rankInJob ? `Rank ${e.rankInJob}` : "Unranked"}>
                        {e?.rankInJob ? `#${e.rankInJob}` : "–"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="flex items-center gap-1 truncate text-xs text-muted">
                          {c.profile.location && <><MapPin className="size-3" />{c.profile.location} · </>}
                          {c.profile.years !== undefined ? `${c.profile.years} yrs` : "Experience unknown"}
                        </p>
                        {call?.calledBy && (
                          <p className="truncate text-xs text-muted">
                            Called by {call.calledBy.name} · {new Date(call.startedAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusChip status={c.status} />
                        <span className="text-xs text-muted">{e?.overall !== undefined ? `${e.overall.toFixed(1)} / 10` : "Not scored"}</span>
                      </div>
                    </Card>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === "Ranking" && (
          <div role="tabpanel">
          <ol className="space-y-2" aria-label="Ranking">
            {ranked.map(({ c, e }) => (
              <li key={c.id}>
                <a href={`#/candidate/${c.id}`} className="block rounded-3xl">
                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="w-8 font-display text-lg font-semibold">{e?.rankInJob ?? "–"}</span>
                      <span className="flex-1 truncate font-medium">{c.name}</span>
                      <span className="font-display text-lg font-semibold">{e?.overall?.toFixed(1) ?? "Unranked"}</span>
                    </div>
                    {e?.overall !== undefined && (
                      <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                        {[["Fluency", e.fluency?.value], ["JD fit", e.jdAlignment?.value], ["Complete", e.completeness?.value]].map(([k, v]) => (
                          <div key={k as string} className="rounded-xl bg-soft py-1.5">
                            <dt className="text-muted">{k}</dt>
                            <dd className="font-medium">{(v as number | undefined)?.toFixed(1) ?? "–"}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </Card>
                </a>
              </li>
            ))}
          </ol>
          </div>
        )}

        {tab === "Criteria" && (
          <Card role="tabpanel" className="space-y-4">
            {saveError && <ErrorNotice message={saveError} />}
            <JobForm
              key={job.id}
              initial={job}
              submitLabel={saved ? "Saved" : "Save criteria"}
              onSubmit={async (draft) => {
                setSaveError(undefined);
                try {
                  await db.jobs.update(job.id, draft);
                  await rescoreJob(job.id);
                  setSaved(true);
                  setTimeout(() => setSaved(false), 1500);
                } catch (e) {
                  setSaveError(errorText(e));
                }
              }}
            />
          </Card>
        )}
      </main>
      <UploadDialog jobId={job.id} open={uploading} onClose={() => setUploading(false)} />
      <AddCandidateDialog jobId={job.id} open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

async function rescoreJob(jobId: string) {
  const candidates = await db.candidates.where("jobId").equals(jobId).toArray();
  for (const c of candidates) {
    const last = await db.calls.where("candidateId").equals(c.id).reverse().sortBy("startedAt").then((x) => x[0]);
    if (last?.transcript) await evaluate(last.id, false);
  }
  await rerank(jobId);
}
