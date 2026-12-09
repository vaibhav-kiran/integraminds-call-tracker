import { FileUp } from "lucide-react";
import { useState } from "react";
import { COLUMNS, type Column } from "../../core/parse/columns";
import { draftsFromRows, markDuplicates, readUploads, saveDrafts, type Draft, type NeedsMapping } from "../../services/upload";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { ErrorNotice, errorText } from "../components/Notice";

const COLUMN_LABEL: Record<Column, string> = {
  name: "Name", phone: "Phone", email: "Email", location: "Location", currentOrg: "Organisation",
  years: "Experience", qualification: "Qualification", skills: "Skills", title: "Designation",
};

export function UploadDialog({ jobId, open, onClose }: { jobId: string; open: boolean; onClose: () => void }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [mappings, setMappings] = useState<NeedsMapping[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastFiles, setLastFiles] = useState<File[]>([]);

  const reset = () => {
    setDrafts([]);
    setMappings([]);
    setErrors([]);
  };
  const close = () => {
    reset();
    onClose();
  };

  const load = async (files: File[]) => {
    setBusy(true);
    setLastFiles(files);
    try {
      const r = await readUploads(files);
      setDrafts(await markDuplicates(jobId, r.drafts));
      setMappings(r.mappings);
      setErrors(r.errors);
    } catch (e) {
      setErrors([errorText(e)]);
    } finally {
      setBusy(false);
    }
  };

  const applyMapping = async (m: NeedsMapping) => {
    const next = draftsFromRows(m.file.name, m.rows, m.mapping);
    setDrafts(await markDuplicates(jobId, [...drafts, ...next]));
    setMappings((all) => all.filter((x) => x !== m));
  };

  const included = drafts.filter((d) => d.include).length;

  return (
    <Dialog open={open} onClose={close} title="Upload candidates">
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-line p-6 text-center hover:bg-soft">
          <FileUp className="size-7 text-muted" />
          <span className="font-medium">{busy ? "Reading files…" : "Choose files"}</span>
          <span className="text-xs text-muted">CSV, Excel, PDF, DOC or DOCX. Pick one or many.</span>
          <input
            type="file"
            multiple
            accept=".csv,.xlsx,.xls,.pdf,.doc,.docx"
            className="sr-only"
            aria-label="Choose files"
            onChange={(e) => {
              void load([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>

        {errors.map((err) => <ErrorNotice key={err} message={err} onRetry={() => void load(lastFiles)} />)}

        {mappings.map((m) => (
          <div key={m.file.name} className="space-y-2 rounded-2xl border border-line p-4">
            <p className="text-sm font-medium">Match the columns in {m.file.name}</p>
            {COLUMNS.map((col) => (
              <label key={col} className="flex items-center gap-2 text-sm">
                <span className="w-28 shrink-0">{COLUMN_LABEL[col]}</span>
                <select
                  className="field py-2"
                  value={m.mapping[col] ?? ""}
                  onChange={(e) => setMappings((all) => all.map((x) => (x === m ? { ...x, mapping: { ...x.mapping, [col]: e.target.value || undefined } } : x)))}
                >
                  <option value="">Not in file</option>
                  {m.headers.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
            ))}
            <Button variant="secondary" disabled={!m.mapping.name || !(m.mapping.phone || m.mapping.email)} onClick={() => void applyMapping(m)}>
              Use these columns
            </Button>
          </div>
        ))}

        {drafts.length > 0 && (
          <>
            <p className="eyebrow">Preview · {drafts.length} found</p>
            <ul className="space-y-2">
              {drafts.map((d) => (
                <li key={d.key} className="rounded-2xl border border-line p-3">
                  <label className="flex min-h-11 items-start gap-3">
                    <input type="checkbox" className="mt-1 size-5 accent-[#0c1f1b]" checked={d.include} onChange={(e) => setDrafts((all) => all.map((x) => (x === d ? { ...x, include: e.target.checked } : x)))} />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-medium">{d.name || "Unnamed"}</span>
                      <span className="block truncate text-muted">{[d.phone, d.email].filter(Boolean).join(" · ") || "No contact found"}</span>
                      {d.summary && <span className="mt-1 block text-xs text-muted">{d.summary}</span>}
                      {d.duplicate && <span className="mt-1 block text-xs font-medium text-[#86372e] dark:text-[#eab1a9]">Duplicate: {d.duplicate}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <Button
              className="w-full"
              disabled={!included || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await saveDrafts(jobId, drafts);
                  close();
                } catch (e) {
                  setErrors([errorText(e)]);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Add {included} {included === 1 ? "candidate" : "candidates"}
            </Button>
          </>
        )}
      </div>
    </Dialog>
  );
}
