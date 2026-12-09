import { FIELDS, type FormValues, type Status } from "./types";

const STATUS_TEXT: Partial<Record<Status, string>> = {
  shortlisted: "PHONE SCREENED - SHORTLISTED",
  on_hold: "PHONE SCREENED - ON HOLD",
  not_shortlisted: "PHONE SCREENED - NOT SHORTLISTED",
};

export function buildNote(domainTag: string, values: FormValues, status: Status): string {
  const lines = FIELDS.map(([key, label]) => `*${label}:* ${values[key] ?? ""}`.trimEnd());
  const statusLine = `*Current Status:* ${STATUS_TEXT[status] ?? ""}`.trimEnd();
  return [`*Candidate - ${domainTag.toUpperCase()}*`, "", ...lines, statusLine].join("\n");
}
