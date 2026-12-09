import { useState } from "react";
import type { Job } from "../../core/types";
import { Button } from "../components/Button";
import { TagInput } from "../components/TagInput";

type JobDraft = Omit<Job, "id" | "createdAt">;

export const EMPTY_JOB: JobDraft = { title: "", domainTag: "", description: "", mustHave: [], niceToHave: [], minYears: 0 };

export function JobForm({ initial, submitLabel, onSubmit }: { initial: JobDraft; submitLabel: string; onSubmit: (j: JobDraft) => void | Promise<void> }) {
  const [job, setJob] = useState(initial);
  const set = <K extends keyof JobDraft>(k: K, v: JobDraft[K]) => setJob((j) => ({ ...j, [k]: v }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(job);
      }}
    >
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Job title</span>
        <input required className="field" value={job.title} onChange={(e) => set("title", e.target.value)} placeholder="Soft Skills Trainer" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Domain tag</span>
        <input required className="field" value={job.domainTag} onChange={(e) => set("domainTag", e.target.value)} placeholder="Soft Skills Trainer" />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Job description</span>
        <textarea className="field min-h-28" value={job.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className="space-y-1.5">
        <label htmlFor="must" className="text-sm font-medium">Must-have skills</label>
        <TagInput id="must" value={job.mustHave} onChange={(v) => set("mustHave", v)} placeholder="Type and press Enter" />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="nice" className="text-sm font-medium">Nice-to-have skills</label>
        <TagInput id="nice" value={job.niceToHave} onChange={(v) => set("niceToHave", v)} placeholder="Type and press Enter" />
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Minimum years of experience</span>
        <input type="number" min={0} step={0.5} inputMode="decimal" className="field" value={job.minYears} onChange={(e) => set("minYears", Number(e.target.value))} />
      </label>
      <Button type="submit" className="w-full">{submitLabel}</Button>
    </form>
  );
}
