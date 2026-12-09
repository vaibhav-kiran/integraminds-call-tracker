import { useLiveQuery } from "dexie-react-hooks";
import { Briefcase, Plus } from "lucide-react";
import { useState } from "react";
import type { Status } from "../../core/types";
import { db, newId } from "../../db";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Dialog } from "../components/Dialog";
import { Header } from "../components/Header";
import { StatusChip } from "../components/StatusChip";
import { go } from "../router";
import { EMPTY_JOB, JobForm } from "./JobForm";

export function JobsScreen() {
  const [creating, setCreating] = useState(false);
  const jobs = useLiveQuery(async () => {
    const all = await db.jobs.orderBy("createdAt").reverse().toArray();
    return Promise.all(
      all.map(async (job) => {
        const candidates = await db.candidates.where("jobId").equals(job.id).toArray();
        const counts: Partial<Record<Status, number>> = {};
        candidates.forEach((c) => (counts[c.status] = (counts[c.status] ?? 0) + 1));
        return { job, total: candidates.length, counts };
      }),
    );
  });

  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-24">
        <div className="flex items-end justify-between pt-2">
          <div>
            <p className="eyebrow">01 · Jobs</p>
            <h1 className="text-2xl">Open roles</h1>
          </div>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New job
          </Button>
        </div>
        {jobs?.length === 0 && (
          <Card className="py-10 text-center">
            <Briefcase className="mx-auto mb-3 size-8 text-muted" />
            <p className="font-medium">No jobs yet</p>
            <p className="text-sm text-muted">Create a job, then upload candidates to screen.</p>
          </Card>
        )}
        <ul className="space-y-3">
          {jobs?.map(({ job, total, counts }) => (
            <li key={job.id}>
              <a href={`#/job/${job.id}`} className="block rounded-3xl">
                <Card className="space-y-3 transition hover:border-ink/20">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="eyebrow truncate">{job.domainTag}</p>
                      <h2 className="truncate text-lg">{job.title}</h2>
                    </div>
                    <span className="shrink-0 rounded-full bg-soft px-3 py-1 text-sm">{total} candidates</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(Object.entries(counts) as [Status, number][]).map(([s, n]) => (
                      <span key={s} className="inline-flex items-center gap-1">
                        <StatusChip status={s} />
                        <span className="text-xs text-muted">{n}</span>
                      </span>
                    ))}
                  </div>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      </main>
      <Dialog open={creating} onClose={() => setCreating(false)} title="New job">
        <JobForm
          initial={EMPTY_JOB}
          submitLabel="Create job"
          onSubmit={async (draft) => {
            const id = newId();
            await db.jobs.add({ ...draft, id, createdAt: Date.now() });
            setCreating(false);
            go(`/job/${id}`);
          }}
        />
      </Dialog>
    </>
  );
}
