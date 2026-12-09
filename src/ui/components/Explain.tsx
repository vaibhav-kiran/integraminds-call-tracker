import { useState } from "react";
import { getSettings, saveSettings } from "../../services/settings";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

const TEXT: Record<string, { title: string; body: string }> = {
  call: {
    title: "Calling from your SIM",
    body: "Screening Desk places the call from your own phone number and reads the call log afterwards to see whether the call connected and how long it lasted. Android will ask you to allow phone calls and call log access.",
  },
  record: {
    title: "Recording on speaker",
    body: "In speakerphone mode the app turns on the speaker and records the microphone while the call runs. Only calls you start from this app are recorded. Android will ask for microphone and notification access; on most phones also turn on Call audio access in Settings › Recording, or Android records silence once the call connects. Tell the candidate the call is recorded.",
  },
};

let pending: ((ok: boolean) => void) | undefined;
let show: ((key: string) => void) | undefined;

export function explainOnce(key: keyof typeof TEXT): Promise<boolean> {
  if (getSettings().explained.includes(key) || !show) return Promise.resolve(true);
  return new Promise((resolve) => {
    pending = resolve;
    show!(key);
  });
}

export function ExplainHost() {
  const [key, setKey] = useState<string>();
  show = setKey;
  const close = (ok: boolean) => {
    if (ok && key) saveSettings({ explained: [...getSettings().explained, key] });
    setKey(undefined);
    const resolve = pending;
    pending = undefined;
    resolve?.(ok);
  };
  const t = key ? TEXT[key] : undefined;
  return (
    <Dialog open={!!t} onClose={() => close(false)} title={t?.title ?? ""}>
      <p className="text-sm text-muted">{t?.body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => close(false)}>Not now</Button>
        <Button onClick={() => close(true)}>Continue</Button>
      </div>
    </Dialog>
  );
}
