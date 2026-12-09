import { describe, expect, it } from "vitest";
import { DEFAULT_QUESTIONS } from "../../src/config";
import { cleanTranscript } from "../../src/core/extract/clean";
import { extractAnswers } from "../../src/core/extract/answers";

// Real cloud transcript of a 158 s vivo call: ~30 s chunks, the recruiter reading the checklist aloud,
// and Whisper hallucinating over the silent tail.
const VIVO_CALL = [
  { start: 0, end: 28.9, text: "Hello. Hello. Where are you currently working? Bangalore. What is your total experience? 3 years. How much of it is relevant for this role? Quite relevant. What is your highest qualification? A graduate. What are you based off right now? Bangalore. What is your current CTC?" },
  { start: 28.9, end: 58.64, text: "CTC, LPA, what CTC are you expecting? Around 15. Which location do you prefer? Bangalore. What is your notice period? 6 months. Which mode of working are you looking for? Offline. Are you open to working from office? Yes. Why are you looking for a change? Because it's not convenient." },
  { start: 58.9, end: 61.02, text: "Okay, thank you." },
  { start: 73.77, end: 103.75, text: "CTC, LPA, LPA, LPA, LPA, LPA, LPA." },
  { start: 103.77, end: 133.75, text: "CTC, LPA, lakhs, per annum, notice period, immediate joiner, work from office, hybrid, B.Tech, MBA." },
  { start: 133.77, end: 157.51, text: "Thank you for watching." },
];

describe("cleanTranscript", () => {
  it("drops hallucinated outros, repeated-word loops and hint recitals but keeps real speech", () => {
    const text = cleanTranscript(VIVO_CALL).map((s) => s.text).join(" ");
    expect(text).not.toMatch(/watching|LPA, LPA|per annum/);
    expect(text).toContain("Okay, thank you.");
    expect(text).toContain("working from office?");
  });

  it("drops a short repeated-word loop", () => {
    expect(cleanTranscript([{ start: 0, end: 5, text: "CTC, LPA, LPA, LPA, LPA." }])).toHaveLength(0);
  });

  it("keeps short real answers that use hint words", () => {
    expect(cleanTranscript([{ start: 0, end: 2, text: "Work from office." }])).toHaveLength(1);
  });
});

describe("spoken questions", () => {
  it("fills each field from the answer that follows its spoken question, even with 30 s chunks and early taps", () => {
    // Taps land seconds apart inside the first chunk, as in the real call.
    const markers = DEFAULT_QUESTIONS.map((q, i) => ({ field: q.field, at: 11_000 + i * 4_000 }));
    const { values } = extractAnswers(VIVO_CALL, markers, 0, DEFAULT_QUESTIONS);
    expect(values.totalExp).toMatch(/3/);
    expect(values.qualification).toMatch(/graduat/i);
    expect(values.currentLocation).toMatch(/Bengaluru|Bangalore/);
    expect(values.preferredLocation).toMatch(/Bengaluru|Bangalore/);
    expect(values.expectedCtc).toMatch(/15/);
    expect(values.noticePeriod).toMatch(/6 months|180/i);
    expect(values.wfoFlexibility).toMatch(/yes/i);
    expect(values.reasonForChange).toMatch(/not convenient/i);
    expect(values.reasonForChange).not.toMatch(/LPA|watching/);
    expect(values.currentCtc).toBeUndefined(); // the answer was lost in the recording; never guess
  });
});

describe("short spoken replies", () => {
  it("are normalised instead of dropped", () => {
    const markers = DEFAULT_QUESTIONS.map((q, i) => ({ field: q.field, at: 11_000 + i * 4_000 }));
    const { values } = extractAnswers(VIVO_CALL, markers, 0, DEFAULT_QUESTIONS);
    expect(values.expectedCtc).toBe("15 LPA");
    expect(values.relevantExp).toBe("Quite relevant");
    expect(values.workMode).toBe("WFO");
    expect(values.currentOrg).toBe("Bangalore");
    expect(values.reasonForChange).toBe("Because it's not convenient.");
  });
});

describe("sentence splitting", () => {
  it("keeps decimals and abbreviations whole", async () => {
    const { sentences } = await import("../../src/core/extract/clean");
    const parts = sentences({ start: 0, end: 10, text: "My current CTC is 6.5 lakh per annum. I did my M.A. in English. Is that fine?" }).map((s) => s.text);
    expect(parts).toEqual(["My current CTC is 6.5 lakh per annum.", "I did my M.A. in English.", "Is that fine?"]);
  });
});
