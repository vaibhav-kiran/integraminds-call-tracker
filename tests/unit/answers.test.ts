import { describe, expect, it } from "vitest";
import { DEFAULT_QUESTIONS, NOT_DISCUSSED } from "../../src/config";
import { extractAnswers } from "../../src/core/extract/answers";
import { editField, mergeForm } from "../../src/core/extract/form";
import type { Marker, Segment } from "../../src/core/types";

const T0 = 1_000_000;
const segments: Segment[] = [
  { start: 0, end: 3, text: "Hello, is this Priya? Yes, speaking." },
  { start: 10, end: 12, text: "What is your current CTC?" },
  { start: 12.5, end: 16, text: "It is around 6 lakh per annum." },
  { start: 30, end: 32, text: "What is your notice period?" },
  { start: 32.5, end: 35, text: "Um, I can join immediately." },
  { start: 50, end: 52, text: "Why are you looking for a change?" },
  { start: 52.5, end: 55, text: "Hmm." },
];
const markers: Marker[] = [
  { field: "currentCtc", at: T0 + 10_000 },
  { field: "noticePeriod", at: T0 + 30_000 },
  { field: "reasonForChange", at: T0 + 50_000 },
];

describe("answer extraction", () => {
  it("uses question markers to fill fields and skips the recruiter's question", () => {
    const a = extractAnswers(segments, markers, T0, DEFAULT_QUESTIONS);
    expect(a.values.currentCtc).toBe("6 LPA");
    expect(a.values.noticePeriod).toBe("Immediate");
    expect(a.values.reasonForChange).toBeUndefined();
    expect(a.raw.reasonForChange).toBe("Hmm.");
    expect(a.candidateSegments.map((s) => s.text)).not.toContain("What is your current CTC?");
  });

  it("keeps an answer that repeats the question's words", () => {
    const segs: Segment[] = [
      { start: 10, end: 12, text: "What is your total experience" },
      { start: 12.5, end: 15, text: "I have seven years of total experience." },
    ];
    const a = extractAnswers(segs, [{ field: "totalExp", at: T0 + 10_000 }], T0, DEFAULT_QUESTIONS);
    expect(a.values.totalExp).toBe("7 years");
    expect(a.candidateSegments).toHaveLength(1);
  });

  it("splits a segment that holds both the question and the answer", () => {
    const segs: Segment[] = [{ start: 10, end: 14, text: "What is your current CTC? 6 lakh." }];
    const a = extractAnswers(segs, [{ field: "currentCtc", at: T0 + 10_000 }], T0, DEFAULT_QUESTIONS);
    expect(a.values.currentCtc).toBe("6 LPA");
  });

  it("prefers earlier call answers over resume data", () => {
    const first = mergeForm(undefined, { currentLocation: "Mumbai" }, { currentLocation: "Pune" }, {});
    expect(mergeForm(first, { currentLocation: "Mumbai" }, {}, {}).values.currentLocation).toBe("Pune");
    const blank = mergeForm(undefined, {}, {}, {});
    expect(mergeForm(blank, { currentLocation: "Mumbai" }, {}, {}).values.currentLocation).toBe("Mumbai");
  });

  it("falls back to keyword rules without markers", () => {
    const a = extractAnswers(segments, [], T0, DEFAULT_QUESTIONS);
    expect(a.values.currentCtc).toBe("6 LPA");
    expect(a.values.noticePeriod).toBe("Immediate");
    expect(a.values.expectedCtc).toBeUndefined();
  });

  it("writes Not discussed and never overwrites edited fields", () => {
    const first = mergeForm(undefined, { name: "Priya" }, { currentCtc: "6 LPA" }, {});
    expect(first.values.expectedCtc).toBe(NOT_DISCUSSED);
    expect(first.values.name).toBe("Priya");
    const edited = editField(first, "currentCtc", "7 LPA");
    const second = mergeForm(edited, { name: "Priya" }, { currentCtc: "5 LPA", noticePeriod: "Immediate" }, {});
    expect(second.values.currentCtc).toBe("7 LPA");
    expect(second.values.noticePeriod).toBe("Immediate");
  });
});
