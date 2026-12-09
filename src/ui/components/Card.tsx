import type { HTMLAttributes } from "react";
import { cn } from "../cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-3xl border border-line bg-card p-5 shadow-[0_1px_2px_rgba(12,31,27,0.04),0_8px_24px_rgba(12,31,27,0.05)]", className)} {...props} />;
}

export function Section({ index, eyebrow, title, children, action }: { index?: string; eyebrow?: string; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          {(index || eyebrow) && <p className="eyebrow">{[index, eyebrow].filter(Boolean).join(" · ")}</p>}
          <h2 className="text-lg">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
