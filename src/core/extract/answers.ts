import type { FieldKey, FormValues, Marker, Question, Segment } from "../types";
import { cleanTranscript, sentences } from "./clean";
import { NORMALISERS } from "./normalise";

const HINTS: Partial<Record<FieldKey, RegExp>> = {
  currentOrg: /\b(working (at|with|for)|company|organi[sz]ation|employer|currently work)/i,
  totalExp: /\b(total|overall)?\s*experience\b/i,
  relevantExp: /\brelevant\b/i,
  qualification: /\b(qualification|degree|education|graduat|studied|b\.?com|m\.?a\b|mba|b\.?tech)/i,
  currentLocation: /\b(based|located|staying|live|current location|where are you)\b/i,
  currentCtc: /\b(ctc|salary|package|lakh|lpa)\b/i,
  expectedCtc: /\bexpect/i,
  preferredLocation: /\b(prefer|relocat)/i,
  noticePeriod: /\b(notice|join)/i,
  workMode: /\b(work mode|remote|hybrid|wfh|full[\s-]time|part[\s-]time|contract|freelance)\b/i,
  wfoFlexibility: /\b(office|wfo)\b/i,
  reasonForChange: /\b(why|reason)\b.{0,40}\b(change|leav|switch|look|move)/i,
};

const CONFLICTS: Partial<Record<FieldKey, RegExp>> = {
  totalExp: /\brelevant\b/i,
  currentCtc: /\bexpect/i,
  currentLocation: /\b(prefer|relocat)/i,
};

const words = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? [];

function isQuestion(seg: Segment, question?: string) {
  if (seg.text.trim().endsWith("?")) return true;
  if (!question) return false;
  const q = new Set(words(question).filter((w) => w.length > 3));
  const s = words(seg.text);
  const firstPerson = s.some((w) => /^(i|i'm|i've|my|me|mine|we|our)$/.test(w));
  return !firstPerson && q.size > 0 && s.filter((w) => q.has(w)).length / q.size >= 0.5;
}

interface Answers {
  values: FormValues;
  raw: FormValues;
  candidateSegments: Segment[];
}

function fill(answers: Answers, field: FieldKey, text: string) {
  if (answers.values[field] || !text.trim()) return;
  const value = NORMALISERS[field]?.(text);
  answers.raw[field] = text.trim();
  if (value) answers.values[field] = value;
}

function splitQuestions(segments: Segment[]): Segment[] {
  return segments.flatMap((seg) => {
    const parts = seg.text.match(/[^?]+\?|[^?]+$/g)?.map((p) => p.trim()).filter(Boolean) ?? [];
    if (parts.length < 2) return [seg];
    const total = parts.reduce((n, p) => n + p.length, 0);
    let t = seg.start;
    return parts.map((text) => {
      const end = t + ((seg.end - seg.start) * text.length) / total;
      const part = { start: t, end, text };
      t = end;
      return part;
    });
  });
}

function fromMarkers(segments: Segment[], markers: Marker[], audioStartMs: number, questions: Question[]): Answers {
  const answers: Answers = { values: {}, raw: {}, candidateSegments: [] };
  const sorted = [...markers].sort((a, b) => a.at - b.at);
  const tolerance = 1;
  sorted.forEach((marker, i) => {
    const from = (marker.at - audioStartMs) / 1000 - tolerance;
    const to = i + 1 < sorted.length ? (sorted[i + 1].at - audioStartMs) / 1000 - tolerance : Infinity;
    const inWindow = segments.filter((s) => s.start >= from && s.start < to);
    const question = questions.find((q) => q.field === marker.field)?.text;
    let firstAnswer = 0;
    while (firstAnswer < inWindow.length && isQuestion(inWindow[firstAnswer], question)) firstAnswer++;
    const spoken = inWindow.slice(firstAnswer);
    answers.candidateSegments.push(...spoken);
    fill(answers, marker.field, spoken.map((s) => s.text).join(" "));
  });
  return answers;
}

function fromKeywords(segments: Segment[]): Answers {
  const answers: Answers = { values: {}, raw: {}, candidateSegments: segments.filter((s) => !isQuestion(s)) };
  const matches = (field: FieldKey, text: string) => HINTS[field]?.test(text) && !CONFLICTS[field]?.test(text);
  const fields = Object.keys(HINTS) as FieldKey[];

  segments.forEach((seg, i) => {
    if (!isQuestion(seg)) return;
    const reply: string[] = [];
    for (let j = i + 1; j < segments.length && !isQuestion(segments[j]); j++) reply.push(segments[j].text);
    const field = fields.find((f) => matches(f, seg.text) && !answers.raw[f]);
    if (field) fill(answers, field, reply.join(" "));
  });

  for (const field of fields) {
    if (answers.values[field] || field === "reasonForChange") continue;
    const seg = answers.candidateSegments.find((s) => matches(field, s.text) && NORMALISERS[field]?.(s.text));
    if (seg) fill(answers, field, seg.text);
  }
  return answers;
}

const STOP = new Set(["what", "your", "are", "you", "the", "for", "this", "how", "which", "can", "tell", "about", "please", "that", "with", "have", "and", "from", "off", "any"]);
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
const keyWords = (s: string) => new Set(words(s).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));

/** Which checklist question a spoken question is, by shared key words ("What are you based off right now?" ≈ "Where are you based right now?"). */
function matchQuestion(sentence: string, questions: Question[], used: Set<FieldKey>) {
  const said = keyWords(sentence);
  let best: { field: FieldKey; score: number } | undefined;
  for (const q of questions) {
    if (used.has(q.field)) continue;
    const want = keyWords(q.text);
    if (!want.size) continue;
    const score = [...want].filter((w) => said.has(w)).length / want.size;
    if (score >= 0.5 && (!best || score > best.score)) best = { field: q.field, score };
  }
  return best?.field;
}

/**
 * When the recruiter reads the checklist aloud, each answer is simply what follows its question in the transcript.
 * This does not depend on tap timing or on how coarsely the speech engine chunked the audio.
 */
function fromSpokenQuestions(segments: Segment[], questions: Question[]): Answers & { matched: number } {
  const answers: Answers & { matched: number } = { values: {}, raw: {}, candidateSegments: [], matched: 0 };
  const parts = segments.flatMap(sentences);
  const used = new Set<FieldKey>();
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].text.endsWith("?")) continue;
    const field = matchQuestion(parts[i].text, questions, used);
    if (!field) continue;
    const reply: Segment[] = [];
    for (let j = i + 1; j < parts.length && !parts[j].text.endsWith("?"); j++) reply.push(parts[j]);
    used.add(field);
    answers.matched++;
    answers.candidateSegments.push(...reply);
    fill(answers, field, reply.map((s) => s.text).join(" "));
  }
  return answers;
}

export function extractAnswers(segments: Segment[], markers: Marker[], audioStartMs: number, questions: Question[]) {
  const clean = cleanTranscript(segments);
  const split = splitQuestions(clean);
  const timed = markers.length ? fromMarkers(split, markers, audioStartMs, questions) : fromKeywords(split);
  const spoken = fromSpokenQuestions(clean, questions);
  if (spoken.matched < 2) return timed;
  // Spoken questions are the most reliable anchor; taps and keywords fill whatever was not read aloud.
  for (const field of Object.keys(timed.values) as FieldKey[]) {
    if (!spoken.raw[field]) {
      spoken.values[field] = timed.values[field];
      spoken.raw[field] = timed.raw[field];
    }
  }
  const seen = new Set(spoken.candidateSegments.map((s) => s.text));
  return { values: spoken.values, raw: spoken.raw, candidateSegments: [...spoken.candidateSegments, ...timed.candidateSegments.filter((s) => !seen.has(s.text))] };
}
