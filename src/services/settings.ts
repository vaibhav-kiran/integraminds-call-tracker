import { useSyncExternalStore } from "react";
import { DEFAULT_QUESTIONS } from "../config";
import type { Question } from "../core/types";

export interface Settings {
  recordingMode: "A" | "B";
  recorderFolder?: { uri: string; name: string };
  engine: "whisper" | "groq";
  model: "tiny" | "base" | "small";
  language: "auto" | "en" | "hi";
  groqKey: string;
  questions: Question[];
  dark: boolean;
  explained: string[];
}

const KEY = "screening-desk:settings";
const DEFAULTS: Settings = {
  recordingMode: "B",
  engine: "whisper",
  model: "base",
  language: "en",
  groqKey: "",
  questions: DEFAULT_QUESTIONS,
  dark: false,
  explained: [],
};

const listeners = new Set<() => void>();
let cache: Settings | undefined;

export function getSettings(): Settings {
  cache ??= { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  return cache!;
}

export function saveSettings(patch: Partial<Settings>) {
  cache = { ...getSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export function useSettings() {
  return useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), getSettings);
}
