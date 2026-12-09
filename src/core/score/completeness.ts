import { NOT_DISCUSSED } from "../../config";
import type { FormValues, Question, Score } from "../types";

export function completeness(answered: FormValues, questions: Question[]): Score {
  const fields = [...new Set(questions.map((q) => q.field))];
  const got = fields.filter((f) => answered[f] && answered[f] !== NOT_DISCUSSED);
  const value = fields.length ? Math.round((got.length / fields.length) * 100) / 10 : 0;
  return { value, reason: `${got.length} of ${fields.length} screening questions answered.` };
}
