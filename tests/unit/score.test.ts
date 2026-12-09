import { describe, expect, it } from "vitest";
import { buildNote } from "../../src/core/note";
import { rank } from "../../src/core/rank/rank";
import { jdAlignment } from "../../src/core/score/alignment";
import { completeness } from "../../src/core/score/completeness";
import { fluency } from "../../src/core/score/fluency";
import { overall, suggestStatus } from "../../src/core/score/overall";
import { DEFAULT_QUESTIONS } from "../../src/config";
import type { Job, Segment } from "../../src/core/types";

const job: Job = { id: "j", title: "Trainer", domainTag: "Soft Skills Trainer", description: "", mustHave: ["soft skills", "corporate training", "excel"], niceToHave: ["TTT"], minYears: 5, createdAt: 0 };

describe("scores", () => {
  it("rates natural speech highly and quotes the numbers", () => {
    const fluent: Segment[] = Array.from({ length: 6 }, (_, i) => ({ start: i * 10, end: i * 10 + 8, text: "I have been training corporate teams in communication for many years now, and I enjoy it a lot." }));
    const f = fluency(fluent)!;
    expect(f.value).toBeGreaterThanOrEqual(9);
    expect(f.reason).toMatch(/\d+ words\/min, 0 fillers per 100 words, 0 long pauses, 100% complete sentences/);
    const halting: Segment[] = Array.from({ length: 6 }, (_, i) => ({ start: i * 10, end: i * 10 + 9, text: "um so like basically uh you know I um" }));
    expect(fluency(halting)!.value).toBeLessThan(5);
    expect(fluency([{ start: 0, end: 1, text: "Yes." }])).toBeUndefined();
  });

  it("weights must-have skills, nice-to-have and experience", () => {
    const j = jdAlignment(job, "Soft skills and corporate training. TTT certified.", 5);
    expect(j.value).toBe(7.7);
    expect(j.reason).toBe("Matched: soft skills, corporate training. Missing: excel. Nice-to-have: TTT. 5 yrs vs 5 required.");
    expect(jdAlignment({ ...job, mustHave: [], niceToHave: [], minYears: 0 }, "", undefined).value).toBe(10);
  });

  it("counts answered questions and applies the overall formula and thresholds", () => {
    expect(completeness({ currentCtc: "6 LPA", noticePeriod: "Not discussed" }, DEFAULT_QUESTIONS).value).toBe(0.8);
    expect(overall({ value: 8, reason: "" }, { value: 8, reason: "" }, { value: 5, reason: "" })).toBe(7.7);
    expect(suggestStatus(7.5)).toBe("shortlisted");
    expect(suggestStatus(7.4)).toBe("on_hold");
    expect(suggestStatus(5)).toBe("on_hold");
    expect(suggestStatus(4.9)).toBe("not_shortlisted");
  });

  it("ranks by overall and lists unranked last", () => {
    const r = rank([{ id: "a", overall: 5 }, { id: "b" }, { id: "c", overall: 9 }]);
    expect(r.map((x) => [x.id, x.rank])).toEqual([["c", 1], ["a", 2], ["b", undefined]]);
  });
});

describe("copy note", () => {
  it("matches the agreed format exactly", () => {
    const note = buildNote("Soft Skills Trainer", { name: "Priya", contact: "+919876543210", currentCtc: "6 LPA" }, "shortlisted");
    expect(note.split("\n").slice(0, 4)).toEqual(["*Candidate - SOFT SKILLS TRAINER*", "", "*Name:* Priya", "*Contact Number:* +919876543210"]);
    expect(note).toContain("\n*Email ID:*\n");
    expect(note).toContain("*Work Mode Flexibility (WFO):*");
    expect(note.split("\n").at(-1)).toBe("*Current Status:* PHONE SCREENED - SHORTLISTED");
    expect(note.split("\n")).toHaveLength(19);
  });
});
