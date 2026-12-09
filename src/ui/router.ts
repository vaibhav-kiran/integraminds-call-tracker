import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => (addEventListener("hashchange", cb), () => removeEventListener("hashchange", cb));

export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return hash.replace(/^#\/?/, "").split("/").filter(Boolean);
}

export const go = (path: string) => {
  location.hash = path;
};
