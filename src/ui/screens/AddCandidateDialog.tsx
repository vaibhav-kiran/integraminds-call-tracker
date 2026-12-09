import { useState } from "react";
import { COLUMNS, type Column } from "../../core/parse/columns";
import { draftsFromRows, markDuplicates, saveDrafts } from "../../services/upload";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { ErrorNotice, errorText } from "../components/Notice";

const FIELDS: [Column, string, string?][] = [
  ["name", "Name"],
  ["phone", "Phone", "tel"],
  ["email", "Email", "email"],
  ["location", "Current location"],
  ["years", "Total experience (years)"],
  ["currentOrg", "Current organisation"],
  ["title", "Designation"],
  ["qualification", "Qualification"],
  ["skills", "Skills (comma separated)"],
];

const EMPTY = Object.fromEntries(COLUMNS.map((c) => [c, ""])) as Record<Column, string>;
const MAPPING = Object.fromEntries(COLUMNS.map((c) => [c, c])) as Record<Column, string>;

export function AddCandidateDialog({ jobId, open, onClose }: { jobId: string; open: boolean; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [duplicate, setDuplicate] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const close = () => {
    setValues(EMPTY);
    setDuplicate(undefined);
    setError(undefined);
    onClose();
  };

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const [draft] = await markDuplicates(jobId, draftsFromRows("Manual entry", [values], MAPPING));
      if (draft.duplicate && duplicate !== draft.duplicate) {
        setDuplicate(draft.duplicate);
        return;
      }
      await saveDrafts(jobId, [{ ...draft, include: true }]);
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} title="Add candidate">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {FIELDS.map(([key, label, type]) => (
          <label key={key} className="block space-y-1.5">
            <span className="text-sm font-medium">{label}</span>
            <input
              className="field"
              type={type ?? "text"}
              inputMode={key === "years" ? "decimal" : type === "tel" ? "tel" : undefined}
              required={key === "name" || key === "phone"}
              value={values[key]}
              onChange={(e) => {
                setValues((v) => ({ ...v, [key]: e.target.value }));
                setDuplicate(undefined);
              }}
            />
          </label>
        ))}
        {duplicate && <p role="alert" className="text-sm font-medium text-[#86372e] dark:text-[#eab1a9]">Duplicate: {duplicate}. Tap again to add anyway.</p>}
        {error && <ErrorNotice message={error} onRetry={() => void submit()} />}
        <Button type="submit" className="w-full" disabled={busy}>
          {duplicate ? "Add anyway" : "Add candidate"}
        </Button>
      </form>
    </Dialog>
  );
}
