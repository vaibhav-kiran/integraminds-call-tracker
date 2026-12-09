import type { Status } from "../../core/types";
import { cn } from "../cn";

export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  calling: "Calling",
  shortlisted: "Shortlisted",
  on_hold: "On Hold",
  not_shortlisted: "Not Shortlisted",
};

const STYLE: Record<Status, string> = {
  new: "bg-[#ecf0ed] text-[#3f504a] dark:bg-[#1f302b] dark:text-[#c3d3cc]",
  calling: "bg-[#e2edfb] text-[#1d4f91] dark:bg-[#17304f] dark:text-[#a9c9f2]",
  shortlisted: "bg-[#e1f4e7] text-[#1d6638] dark:bg-[#173a26] dark:text-[#9fe0b5]",
  on_hold: "bg-[#fbefd8] text-[#7f5200] dark:bg-[#3d2f12] dark:text-[#f1cd85]",
  not_shortlisted: "bg-[#f2e5e3] text-[#86372e] dark:bg-[#3b2220] dark:text-[#eab1a9]",
};

export function StatusChip({ status }: { status: Status }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap", STYLE[status])}>
      {status === "calling" && <span className="size-1.5 rounded-full bg-current animate-pulse" />}
      {STATUS_LABEL[status]}
    </span>
  );
}
