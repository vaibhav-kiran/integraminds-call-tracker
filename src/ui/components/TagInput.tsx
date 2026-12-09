import { X } from "lucide-react";
import { useState } from "react";

export function TagInput({ id, value, onChange, placeholder }: { id: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const items = draft.split(",").map((s) => s.trim()).filter((s) => s && !value.includes(s));
    if (items.length) onChange([...value, ...items]);
    setDraft("");
  };
  return (
    <div className="field flex flex-wrap items-center gap-2 py-2">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-soft py-1 pl-3 pr-1 text-xs">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} className="relative grid size-6 place-items-center rounded-full hover:bg-line after:absolute after:-inset-2.5 after:content-['']" onClick={() => onChange(value.filter((t) => t !== tag))}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        placeholder={placeholder}
        className="min-w-24 flex-1 bg-transparent py-1 outline-none"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
      />
    </div>
  );
}
