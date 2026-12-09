import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Circle, Mic, PhoneOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CONSENT_LINE } from "../../config";
import { db } from "../../db";
import { isNative, phone } from "../../native";
import { endCall, mark } from "../../services/callFlow";
import { runProcessing } from "../../services/processing";
import { useSettings } from "../../services/settings";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ErrorNotice, errorText } from "../components/Notice";
import { cn } from "../cn";
import { go } from "../router";

export function InCallScreen({ callId }: { callId: string }) {
  const call = useLiveQuery(() => db.calls.get(callId), [callId]);
  const candidate = useLiveQuery(() => (call ? db.candidates.get(call.candidateId) : undefined), [call?.candidateId]);
  const { questions, recorderFolder } = useSettings();
  const [now, setNow] = useState(Date.now());
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string>();
  const sawActive = useRef(false);
  const [live, setLive] = useState(false);

  const finish = async () => {
    if (ending) return;
    setEnding(true);
    setError(undefined);
    try {
      // Ending from the app ends the real phone call too, so the call log is written right away.
      if (isNative && !(await phone.isIdle())) await phone.hangUp();
      const done = await endCall(callId);
      if (done.outcome === "connected" && done.recordingFile) void runProcessing(callId);
      go(`/candidate/${done.candidateId}`);
    } catch (e) {
      setError(errorText(e));
      setEnding(false);
    }
  };

  useEffect(() => {
    const t = setInterval(async () => {
      setNow(Date.now());
      if (!isNative) return;
      const idle = await phone.isIdle();
      setLive(!idle);
      if (!idle) sawActive.current = true;
      else if (sawActive.current && !error) void finish();
    }, 1000);
    return () => clearInterval(t);
  });

  useEffect(() => {
    if (call?.outcome && !ending) go(`/candidate/${call.candidateId}`);
  }, [call?.outcome, call?.candidateId, ending]);

  if (!call || !candidate || call.outcome) return null;
  const elapsed = Math.max(0, Math.floor((now - call.startedAt) / 1000));
  const asked = new Map(call.markers.map((m) => [m.field, m.at]));

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 px-4 pb-32 pt-[max(1rem,env(safe-area-inset-top))]">
      <Card className="space-y-2 text-center">
        <p className="eyebrow">On call</p>
        <h1 className="text-2xl">{candidate.name}</h1>
        <p className="font-display text-4xl font-semibold tabular-nums" aria-live="off">
          {String(Math.floor(elapsed / 60)).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")}
        </p>
        {call.recordingStartedAt !== undefined ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-[#fbe9e7] px-3 py-1 text-xs font-medium text-[#8a2f25] dark:bg-[#3b2220] dark:text-[#eab1a9]">
            <Mic className="size-3.5 animate-pulse" /> Recording on · keep speaker on
          </p>
        ) : recorderFolder ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-[#fbe9e7] px-3 py-1 text-xs font-medium text-[#8a2f25] dark:bg-[#3b2220] dark:text-[#eab1a9]">
            <Mic className="size-3.5" /> Tap Record on your phone's call screen
          </p>
        ) : null}
      </Card>

      <Card className="bg-soft text-sm">
        <p className="eyebrow mb-1">Opening script</p>
        <p>{CONSENT_LINE}</p>
      </Card>

      <section aria-label="Screening questions" className="space-y-2">
        <p className="eyebrow">Tap each question as you ask it</p>
        {questions.map((q) => {
          const at = asked.get(q.field);
          return (
            <button
              key={q.field}
              onClick={() => mark(callId, q.field)}
              className={cn("flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition", at ? "border-[#2bb3a3] bg-[#e8f7f4] dark:bg-[#123530]" : "border-line bg-card")}
              aria-pressed={!!at}
            >
              {at ? <CheckCircle2 className="size-5 shrink-0 text-[#1f8f82]" /> : <Circle className="size-5 shrink-0 text-muted" />}
              <span className="flex-1">{q.text}</span>
              {at && <span className="text-xs tabular-nums text-muted">{Math.floor((at - call.startedAt) / 60000)}:{String(Math.floor(((at - call.startedAt) / 1000) % 60)).padStart(2, "0")}</span>}
            </button>
          );
        })}
      </section>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Notes</span>
        <textarea className="field min-h-24" defaultValue={call.notes} onBlur={(e) => db.calls.update(callId, { notes: e.target.value })} placeholder="Anything worth remembering" />
      </label>

      {error && <ErrorNotice message={error} onRetry={finish} />}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-card/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <Button size="lg" className="mx-auto flex w-full max-w-2xl bg-[#b3261e] text-white" onClick={finish} disabled={ending}>
          <PhoneOff className="size-5" /> {ending ? (live ? "Hang up the phone call to finish…" : "Checking call…") : "End call"}
        </Button>
      </div>
    </main>
  );
}
