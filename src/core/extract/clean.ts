import type { Segment } from "../types";

// Whisper invents these on silence or music; they are never part of a screening call.
const STOCK = /^(thank you for watching|thanks for watching|please subscribe|subscribe to (my|our) channel|like and subscribe|see you in the next (video|one)|you|bye\.?|\.+)$/i;
// Words from the vocabulary hint older server versions sent; Whisper echoes them back over silence.
const HINT_WORDS = new Set("ctc lpa lakh lakhs per annum notice period immediate joiner work from office hybrid bengaluru hyderabad chennai pune mumbai ahmedabad kochi coimbatore b tech mba recruitment screening call in indian english".split(" "));

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];

/** Hallucinated sentence: stock outro, a run of one repeated word, or a recital of the hint vocabulary. */
function isNoise(sentence: string) {
  const text = sentence.trim();
  if (!text || STOCK.test(text.replace(/[!.]+$/, "").trim())) return true;
  const w = words(text);
  if (w.length >= 4 && new Set(w).size / w.length <= 0.5) return true;
  const hint = w.filter((x) => HINT_WORDS.has(x)).length / Math.max(w.length, 1);
  if (!text.endsWith("?") && ((w.length >= 4 && hint === 1) || (w.length >= 6 && hint >= 0.8))) return true;
  return false;
}

/** Splits a segment into sentences, spreading its time span by character count. */
export function sentences(seg: Segment): Segment[] {
  // Break only where a stop is followed by a space and a new sentence, so "6.5 lakh" and "M.A. in English" stay whole.
  const parts = seg.text.split(/(?<=\?)\s+|(?<=[.!])\s+(?=[A-Z0-9"'])/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [{ ...seg, text: seg.text.trim() }];
  const total = parts.reduce((n, p) => n + p.length, 0);
  let t = seg.start;
  return parts.map((text) => {
    const end = t + ((seg.end - seg.start) * text.length) / total;
    const part = { start: t, end, text };
    t = end;
    return part;
  });
}

/** Drops hallucinated sentences and segments; keeps real speech untouched. */
export function cleanTranscript(segments: Segment[]): Segment[] {
  return segments
    .map((seg) => {
      const kept = sentences(seg).filter((s) => !isNoise(s.text));
      if (!kept.length) return undefined;
      return { start: kept[0].start, end: kept.at(-1)!.end, text: kept.map((s) => s.text).join(" ") };
    })
    .filter((s): s is Segment => !!s);
}
