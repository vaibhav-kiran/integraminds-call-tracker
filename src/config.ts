import type { Question } from "./core/types";

export const SCORING = {
  weights: { fluency: 0.45, jdAlignment: 0.45, completeness: 0.1 },
  shortlistAt: 7.5,
  holdAt: 5.0,
  minConnectedSeconds: 20,
  idealWpm: [110, 160] as const,
};

export const NOT_DISCUSSED = "Not discussed";
export const NOT_CONNECTED_NOTE = "Call not connected";

export const DEFAULT_QUESTIONS: Question[] = [
  { field: "currentOrg", text: "Where are you working currently?" },
  { field: "totalExp", text: "What is your total experience?" },
  { field: "relevantExp", text: "How much of it is relevant to this role?" },
  { field: "qualification", text: "What is your highest qualification?" },
  { field: "currentLocation", text: "Where are you based right now?" },
  { field: "currentCtc", text: "What is your current CTC?" },
  { field: "expectedCtc", text: "What CTC are you expecting?" },
  { field: "preferredLocation", text: "Which location do you prefer?" },
  { field: "noticePeriod", text: "What is your notice period?" },
  { field: "workMode", text: "Which work mode are you looking for?" },
  { field: "wfoFlexibility", text: "Are you open to working from office?" },
  { field: "reasonForChange", text: "Why are you looking for a change?" },
];

export const CONSENT_LINE =
  "Before we start: this call is recorded for screening purposes. Is that okay with you?";

export const WHISPER_MODELS = {
  tiny: { mb: 75, bundled: false },
  base: { mb: 142, bundled: true },
  small: { mb: 466, bundled: false },
} as const;

/** Supabase project for recording upload and cloud transcription. The publishable key is meant to ship in apps; row-level security protects the data. */
export const SUPABASE = {
  url: "https://rnmupvoeteknadtcuray.supabase.co",
  key: "sb_publishable_EzgIr1Wz9m7cR9TryOIa8g_uy3lZNDB",
};
