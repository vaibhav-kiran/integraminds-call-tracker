import { useSyncExternalStore } from "react";
import { DEFAULT_QUESTIONS } from "../config";
import type { Question } from "../core/types";

export interface Settings {
  /** Put app calls on speaker so the in-app recorder hears both sides. */
  speaker: boolean;
  /** Folder of the phone's own call recorder; checked after every call when set. */
  recorderFolder?: { uri: string; name: string };
  /** Learnt on this phone: Android gives the in-app recorder silence during calls. */
  appAudioBlocked: boolean;
  engine: "cloud" | "whisper";
  model: "tiny" | "base" | "small";
  language: "auto" | "en" | "hi";
  questions: Question[];
  dark: boolean;
  explained: string[];
  /** First-launch setup (permissions, call audio, recorder folder) finished on this phone. */
  setupDone: boolean;
}

const KEY = "screening-desk:settings";
const DEFAULTS: Settings = {
  speaker: true,
  appAudioBlocked: false,
  engine: "cloud",
  model: "base",
  language: "en",
  questions: DEFAULT_QUESTIONS,
  dark: false,
  explained: [],
  setupDone: false,
};

const listeners = new Set<() => void>();
let cache: Settings | undefined;

export function getSettings(): Settings {
  if (!cache) {
    const { recordingMode: _mode, groqKey: _key, ...stored } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (stored.engine === "groq") stored.engine = "cloud";
    cache = { ...DEFAULTS, ...stored };
  }
  return cache!;
}

/** In-app recording runs unless this phone is known to block it and its own recorder is set up instead. */
export const recordsInApp = (s: Settings) => !(s.appAudioBlocked && s.recorderFolder);

export function saveSettings(patch: Partial<Settings>) {
  cache = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export function useSettings() {
  return useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), getSettings);
}
