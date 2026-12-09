import { SCORING } from "../../config";
import type { Score, Segment } from "../types";

const FILLERS = /\b(um+|uh+|erm|hmm+|like|you know|matlab|basically|actually|i mean|kind of|sort of)\b/gi;
const LONG_PAUSE_S = 2;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

export function fluency(segments: Segment[]): Score | undefined {
  const spoken = segments.filter((s) => s.text.trim());
  const words = spoken.reduce((n, s) => n + s.text.trim().split(/\s+/).length, 0);
  const seconds = spoken.reduce((n, s) => n + Math.max(0, s.end - s.start), 0);
  if (words < 20 || seconds < 10) return undefined;

  const wpm = Math.round(words / (seconds / 60));
  const [lo, hi] = SCORING.idealWpm;
  const pace = wpm < lo ? clamp(1 - (lo - wpm) / 60) : wpm > hi ? clamp(1 - (wpm - hi) / 60) : 1;

  const fillers = spoken.reduce((n, s) => n + (s.text.match(FILLERS)?.length ?? 0), 0);
  const fillerRate = (fillers / words) * 100;
  const fillerScore = clamp(1 - Math.max(0, fillerRate - 2) / 8);

  const pauses = spoken.slice(1).filter((s, i) => s.start - spoken[i].end > LONG_PAUSE_S && s.start - spoken[i].end < 15).length;
  const pauseScore = clamp(1 - pauses / Math.max(4, spoken.length / 2));

  const complete = spoken.filter((s) => /[.!?]["']?$/.test(s.text.trim()) && s.text.trim().split(/\s+/).length >= 3).length;
  const completeShare = complete / spoken.length;

  const value = round1(10 * (0.4 * pace + 0.3 * fillerScore + 0.15 * pauseScore + 0.15 * completeShare));
  return {
    value,
    reason: `${wpm} words/min, ${round1(fillerRate)} fillers per 100 words, ${pauses} long pauses, ${Math.round(completeShare * 100)}% complete sentences.`,
  };
}
