import type { Call, FieldKey, Question, Segment } from "../core/types";
import { saveFile } from "../services/storage";

export const FAKE_SECONDS_KEY = "fake:callSeconds";
export const FAKE_SILENT_KEY = "fake:silentSeconds";
export const FAKE_NO_RECORDING_KEY = "fake:noRecording";

const FAKE_ANSWERS: Partial<Record<FieldKey, string>> = {
  currentOrg: "I am currently working with Bright Minds Academy as a communication trainer.",
  totalExp: "I have seven years of total experience.",
  relevantExp: "Out of that, around five years is relevant corporate training experience.",
  qualification: "I did my M.A. in English and before that a B.Com.",
  currentLocation: "I am based in Ahmedabad right now.",
  currentCtc: "My current CTC is 6.5 lakh per annum.",
  expectedCtc: "I am expecting around 8 lakh.",
  preferredLocation: "I would prefer Ahmedabad or Pune.",
  noticePeriod: "My notice period is 30 days.",
  workMode: "I am looking for a full-time role, hybrid would be ideal.",
  wfoFlexibility: "Yes, I am okay to work from office three days a week.",
  reasonForChange: "I want to grow into corporate soft skills training. My current role is mostly with college students.",
};

export function fakeTranscript(call: Call, questions: Question[]): Segment[] {
  const origin = call.recordingStartedAt ?? call.startedAt;
  const segments: Segment[] = [{ start: 0.5, end: 3.5, text: "Hello, am I speaking with the candidate? Yes, speaking." }];
  for (const m of call.markers) {
    const t = (m.at - origin) / 1000;
    const q = questions.find((x) => x.field === m.field)?.text ?? "";
    const answer = FAKE_ANSWERS[m.field] ?? "";
    const dur = answer.split(/\s+/).length / 2.3;
    segments.push({ start: t, end: t + 2, text: q }, { start: t + 2.5, end: t + 2.5 + dur, text: answer });
  }
  return segments;
}

export async function fakeRecording(id: string) {
  const sampleRate = 8000;
  const bytes = new Uint8Array(44 + sampleRate);
  const view = new DataView(bytes.buffer);
  const text = (o: number, s: string) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + sampleRate, true); text(8, "WAVE"); text(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate, true); view.setUint16(32, 1, true);
  view.setUint16(34, 8, true); text(36, "data"); view.setUint32(40, sampleRate, true);
  bytes.fill(128, 44);
  return saveFile(`recordings/${id}.wav`, new Blob([bytes], { type: "audio/wav" }));
}
