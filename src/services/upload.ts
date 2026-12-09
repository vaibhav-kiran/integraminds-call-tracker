import { describe, parseResume } from "../core/parse/resume";
import { guessMapping, mappingComplete, rowToCandidate, type Column } from "../core/parse/columns";
import { phoneKey } from "../core/parse/contact";
import type { Candidate, Profile } from "../core/types";
import { db, newId } from "../db";
import { saveFile } from "./storage";

export interface Draft {
  key: string;
  source: string;
  name: string;
  phone: string;
  email: string;
  profile: Profile;
  summary: string;
  resumeText: string;
  file?: File;
  duplicate?: string;
  include: boolean;
}

export interface NeedsMapping {
  file: File;
  headers: string[];
  rows: Record<string, unknown>[];
  mapping: Partial<Record<Column, string>>;
}

export function draftsFromRows(source: string, rows: Record<string, unknown>[], mapping: Partial<Record<Column, string>>): Draft[] {
  return rows
    .map((row) => rowToCandidate(row, mapping))
    .filter((c) => c.name || c.phone || c.email)
    .map((c, i) => ({ key: `${source}#${i}`, source, name: c.name, phone: c.phone, email: c.email, profile: c.profile, summary: describe(c.profile), resumeText: c.text, include: true }));
}

export async function readUploads(files: File[]) {
  const drafts: Draft[] = [];
  const mappings: NeedsMapping[] = [];
  const errors: string[] = [];
  const { kindOf, readRows, readText } = await import("./files");
  for (const file of files) {
    const kind = kindOf(file.name);
    try {
      if (!kind) throw new Error("unsupported file type");
      if (kind === "csv" || kind === "xlsx") {
        const rows = await readRows(file, kind);
        const headers = Object.keys(rows[0] ?? {});
        const mapping = guessMapping(headers);
        if (mappingComplete(mapping)) drafts.push(...draftsFromRows(file.name, rows, mapping));
        else mappings.push({ file, headers, rows, mapping });
      } else {
        const text = await readText(file, kind);
        const r = parseResume(text);
        drafts.push({ key: file.name, source: file.name, ...r, name: r.name || file.name.replace(/\.\w+$/, ""), summary: describe(r.profile), resumeText: text, file, include: true });
      }
    } catch (e) {
      errors.push(`${file.name}: ${e instanceof Error ? e.message : "could not be read"}`);
    }
  }
  return { drafts, mappings, errors };
}

export async function markDuplicates(jobId: string, drafts: Draft[]): Promise<Draft[]> {
  const existing = await db.candidates.where("jobId").equals(jobId).toArray();
  const phones = new Map(existing.filter((c) => c.phone).map((c) => [phoneKey(c.phone), c.name]));
  const emails = new Map(existing.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c.name]));
  return drafts.map((d) => {
    const byPhone = d.phone && phones.get(phoneKey(d.phone));
    const byEmail = d.email && emails.get(d.email.toLowerCase());
    const duplicate = byPhone ? `Same phone as ${byPhone}` : byEmail ? `Same email as ${byEmail}` : undefined;
    if (d.phone) phones.set(phoneKey(d.phone), d.name);
    if (d.email) emails.set(d.email.toLowerCase(), d.name);
    return { ...d, duplicate, include: !duplicate };
  });
}

export async function saveDrafts(jobId: string, drafts: Draft[]) {
  const now = Date.now();
  const rows: Candidate[] = [];
  for (const [i, d] of drafts.filter((d) => d.include).entries()) {
    const id = newId();
    const resumeFile = d.file ? await saveFile(`resumes/${id}-${d.file.name}`, d.file) : undefined;
    rows.push({ id, jobId, name: d.name, phone: d.phone, email: d.email, resumeFile, resumeText: d.resumeText, profile: d.profile, summary: d.summary, status: "new", statusLocked: false, createdAt: now + i });
  }
  await db.candidates.bulkAdd(rows);
  return rows.length;
}
