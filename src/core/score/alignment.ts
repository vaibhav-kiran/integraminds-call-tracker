import type { Job, Score } from "../types";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, skill: string) => new RegExp(`(^|[^a-z0-9])${escape(skill.toLowerCase())}($|[^a-z0-9])`).test(text);

export function jdAlignment(job: Job, text: string, years: number | undefined): Score {
  const lower = text.toLowerCase();
  const matched = job.mustHave.filter((s) => has(lower, s));
  const missing = job.mustHave.filter((s) => !has(lower, s));
  const nice = job.niceToHave.filter((s) => has(lower, s));

  const mustShare = job.mustHave.length ? matched.length / job.mustHave.length : 1;
  const niceShare = job.niceToHave.length ? nice.length / job.niceToHave.length : 1;
  const expShare = job.minYears > 0 ? Math.min(1, (years ?? 0) / job.minYears) : 1;
  const value = Math.round(10 * (0.7 * mustShare + 0.15 * niceShare + 0.15 * expShare) * 10) / 10;

  const parts = [
    matched.length ? `Matched: ${matched.join(", ")}.` : "",
    missing.length ? `Missing: ${missing.join(", ")}.` : "",
    nice.length ? `Nice-to-have: ${nice.join(", ")}.` : "",
    job.minYears > 0 ? `${years === undefined ? "Experience unknown" : `${Math.round(years * 10) / 10} yrs`} vs ${job.minYears} required.` : "",
  ];
  return { value, reason: parts.filter(Boolean).join(" ") || "No criteria set for this job." };
}
