import { AlertCircle } from "lucide-react";
import { Button } from "./Button";

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#e8c9c4] bg-[#fbf1ef] p-4 text-sm text-[#7a2f26] dark:border-[#5a2f2a] dark:bg-[#2b1816] dark:text-[#f0b8b0]">
      <AlertCircle className="mt-0.5 size-5 shrink-0" />
      <p className="flex-1">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="-my-1.5 px-4" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
