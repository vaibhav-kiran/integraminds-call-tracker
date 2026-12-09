import { Check, Circle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ensurePermissions, isNative, permissionStatus, recorder, type PermissionStatus } from "../../native";
import { getSettings, saveSettings, useSettings } from "../../services/settings";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorNotice, errorText } from "../components/Notice";
import { go } from "../router";

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-3">
        {done ? <Check className="size-5 text-[#1f7a4d]" aria-hidden /> : <Circle className="size-5 text-muted" aria-hidden />}
        <h2 className="text-base">
          <span className="text-muted">{n}. </span>
          {title}
        </h2>
        <span className="sr-only">{done ? "Done" : "Not done"}</span>
      </div>
      {children}
    </Card>
  );
}

/** First launch: ask for every permission up front, then walk through call audio access and the phone's own recorder. */
export function SetupScreen() {
  const settings = useSettings();
  const [perms, setPerms] = useState<PermissionStatus>();
  const [audio, setAudio] = useState(false);
  const [error, setError] = useState<string>();
  const asked = useRef(false);

  const refresh = useCallback(async () => {
    setPerms(await permissionStatus());
    setAudio(await recorder.callAudioAccess().catch(() => false));
  }, []);

  const askAll = useCallback(async () => {
    setError(undefined);
    try {
      await ensurePermissions("call");
      await ensurePermissions("record");
    } catch (e) {
      setError(errorText(e));
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    // Ask straight away on first open; Android shows its own permission prompts one after another.
    if (!asked.current) {
      asked.current = true;
      void askAll();
    }
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [askAll, refresh]);

  const finish = () => {
    const explained = Array.from(new Set([...getSettings().explained, "call", "record"]));
    saveSettings({ setupDone: true, explained, appAudioBlocked: false });
    go("/");
  };

  const required = !!perms?.calls && !!perms?.microphone;

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pb-24 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="space-y-1">
        <p className="eyebrow">Integraminds · Screening Desk</p>
        <h1 className="text-2xl">Set up this phone</h1>
        <p className="text-sm text-muted">Takes a minute. Only calls you start from this app are ever recorded.</p>
      </div>
      {error && <ErrorNotice message={error} />}

      <Step n={1} done={!!perms?.calls} title="Calls and call log">
        <p className="text-sm text-muted">Places calls from your own SIM and reads the call log to see whether each call connected and how long it lasted.</p>
        {!perms?.calls && <Button onClick={() => void askAll()}>Allow</Button>}
      </Step>

      <Step n={2} done={!!perms?.microphone && !!perms?.notifications} title="Microphone and notifications">
        <p className="text-sm text-muted">Records the call the moment you tap Call, and shows a notification while it records.</p>
        {!(perms?.microphone && perms?.notifications) && <Button onClick={() => void askAll()}>Allow</Button>}
        {perms && !perms.microphone && (
          <p className="text-xs text-muted">If Android stopped asking, tap App info › Permissions › Microphone › Allow.</p>
        )}
        {perms && !perms.microphone && <Button variant="ghost" onClick={() => void recorder.openAppInfo()}>App info</Button>}
      </Step>

      <Step n={3} done={audio} title="Call audio access (recommended)">
        <p className="text-sm text-muted">
          Many phones give apps silence once a call connects. This switch lets Screening Desk keep recording calls it started. It never reads your screen.
        </p>
        {!audio && (
          <>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Tap <span className="font-medium">Turn on</span> › Installed (or Downloaded) apps › <span className="font-medium">Screening Desk call audio</span> › switch on › Allow.</li>
              <li>Switch greyed out? Tap <span className="font-medium">App info</span> › ⋮ (top right) › <span className="font-medium">Allow restricted settings</span>, then try again.</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={!isNative} onClick={() => void recorder.openCallAudioSettings()}>Turn on</Button>
              <Button variant="ghost" disabled={!isNative} onClick={() => void recorder.openAppInfo()}>App info</Button>
            </div>
          </>
        )}
      </Step>

      <Step n={4} done={!!settings.recorderFolder} title="Your phone's call recorder (recommended)">
        <p className="text-sm text-muted">
          Some phones (vivo, Pixel, newer OnePlus) block every app from hearing the other person. Their own dialer can still record both sides: leave auto-record off, tap <span className="font-medium">Record</span> on the call screen for screening calls, and Screening Desk picks the file up after each call.
        </p>
        <p className="text-sm">Folder: <span className="font-medium">{settings.recorderFolder?.name ?? "Not chosen"}</span></p>
        <Button
          variant="secondary"
          disabled={!isNative}
          onClick={async () => {
            try {
              saveSettings({ recorderFolder: await recorder.pickFolder() });
            } catch (e) {
              setError(errorText(e));
            }
          }}
        >
          {settings.recorderFolder ? "Change folder" : "Choose folder"}
        </Button>
        <p className="text-xs text-muted">Make one test recording in your dialer first so its folder exists. Usually Recordings › Call (vivo, Samsung, OnePlus) or Music › Recordings › Call Recordings.</p>
      </Step>

      <Button size="lg" className="w-full" disabled={!required} onClick={finish}>
        {required ? "Start using Screening Desk" : "Allow calls and microphone to continue"}
      </Button>
      {required && !audio && !settings.recorderFolder && (
        <p className="text-center text-xs text-muted">You can finish steps 3 and 4 later in Settings › Recording.</p>
      )}
    </main>
  );
}
