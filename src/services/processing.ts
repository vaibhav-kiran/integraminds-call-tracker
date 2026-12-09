import { useSyncExternalStore } from "react";
import { processCall } from "./callFlow";

export interface Job {
  stage: string;
  pct: number;
  error?: string;
}

let state: Record<string, Job> = {};
const listeners = new Set<() => void>();
const set = (callId: string, job: Job | undefined) => {
  state = { ...state };
  if (job) state[callId] = job;
  else delete state[callId];
  listeners.forEach((l) => l());
};

export async function runProcessing(callId: string) {
  if (state[callId] && !state[callId].error) return;
  set(callId, { stage: "start", pct: 0 });
  try {
    await processCall(callId, (stage, pct) => set(callId, { stage, pct }));
    set(callId, undefined);
  } catch (e) {
    set(callId, { stage: "error", pct: 0, error: e instanceof Error ? e.message : String(e) });
  }
}

export function useProcessing(callId: string | undefined) {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => (callId ? state[callId] : undefined),
  );
}
