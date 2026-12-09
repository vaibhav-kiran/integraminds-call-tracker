import Papa from "papaparse";
import { db } from "../db";
import { latestEvaluation } from "../db";
import { getSettings, saveSettings, type Settings } from "./settings";

const VERSION = 1;

export async function exportJson() {
  const [jobs, candidates, calls, evaluations] = await Promise.all([
    db.jobs.toArray(), db.candidates.toArray(), db.calls.toArray(), db.evaluations.toArray(),
  ]);
  return JSON.stringify({ version: VERSION, exportedAt: new Date().toISOString(), settings: getSettings(), jobs, candidates, calls, evaluations });
}

export async function exportRankedCsv() {
  const jobs = new Map((await db.jobs.toArray()).map((j) => [j.id, j]));
  const rows = [];
  for (const c of await db.candidates.toArray()) {
    const e = await latestEvaluation(c.id);
    rows.push({
      job: jobs.get(c.jobId)?.title ?? "", rank: e?.rankInJob ?? "", name: c.name, phone: c.phone, email: c.email,
      status: c.status, overall: e?.overall ?? "", fluency: e?.fluency?.value ?? "", jdAlignment: e?.jdAlignment?.value ?? "",
      completeness: e?.completeness?.value ?? "",
    });
  }
  rows.sort((a, b) => a.job.localeCompare(b.job) || (Number(a.rank) || 1e9) - (Number(b.rank) || 1e9));
  return Papa.unparse(rows);
}

export async function importJson(text: string) {
  const data = JSON.parse(text) as { version: number; settings?: Settings } & Record<"jobs" | "candidates" | "calls" | "evaluations", never[]>;
  if (data.version !== VERSION || !Array.isArray(data.jobs)) throw new Error("This file is not a Screening Desk backup.");
  await db.transaction("rw", [db.jobs, db.candidates, db.calls, db.evaluations], async () => {
    await db.jobs.bulkPut(data.jobs);
    await db.candidates.bulkPut(data.candidates);
    await db.calls.bulkPut(data.calls);
    await db.evaluations.bulkPut(data.evaluations);
  });
  if (data.settings) {
    const current = getSettings();
    const { recordingMode: _m, groqKey: _k, ...imported } = data.settings as Partial<Settings> & { recordingMode?: string; groqKey?: string };
    // Recorder folder and the blocked-audio flag belong to this phone, not to the backup.
    saveSettings({ ...imported, recorderFolder: current.recorderFolder, appAudioBlocked: current.appAudioBlocked, explained: current.explained, setupDone: current.setupDone });
  }
  return data.jobs.length;
}
