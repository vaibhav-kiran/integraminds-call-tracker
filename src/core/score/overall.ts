import { SCORING } from "../../config";
import type { Score, Status } from "../types";

export function overall(f: Score | undefined, j: Score, c: Score) {
  const w = SCORING.weights;
  return Math.round((w.fluency * (f?.value ?? 0) + w.jdAlignment * j.value + w.completeness * c.value) * 10) / 10;
}

export function suggestStatus(score: number): Status {
  if (score >= SCORING.shortlistAt) return "shortlisted";
  if (score >= SCORING.holdAt) return "on_hold";
  return "not_shortlisted";
}

const band = (v: number | undefined, good: string, ok: string, weak: string) =>
  v === undefined ? "" : v >= SCORING.shortlistAt ? good : v >= SCORING.holdAt ? ok : weak;

export function screeningComment(f: Score | undefined, j: Score, c: Score): string {
  const parts = [
    f ? band(f.value, "Good fluency, confident delivery", "Average fluency, clear enough", "Weak fluency, hesitant delivery") : "Fluency not measured",
    band(j.value, "strong domain match", "partial domain match", "weak domain match"),
    band(c.value, "all key details shared", "some details missing", "many details not discussed"),
  ];
  const text = parts.filter(Boolean).join(", ");
  return `${text}.`;
}
