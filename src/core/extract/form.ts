import { NOT_CONNECTED_NOTE, NOT_DISCUSSED } from "../../config";
import { FIELDS, type Candidate, type FieldKey, type Form, type FormValues } from "../types";

const usable = (v: string | undefined) => (v && v !== NOT_DISCUSSED && v !== NOT_CONNECTED_NOTE ? v : undefined);

export function prefillFromResume(c: Candidate): FormValues {
  const p = c.profile;
  return {
    name: c.name,
    contact: c.phone,
    email: c.email,
    currentOrg: p.currentOrg,
    totalExp: p.years !== undefined ? `${p.years} years` : undefined,
    qualification: p.qualifications?.join(", "),
    currentLocation: p.location,
  };
}

export function mergeForm(prev: Form | undefined, prefill: FormValues, extracted: FormValues, raw: FormValues): Form {
  const values: FormValues = {};
  for (const [key] of FIELDS) {
    values[key] = prev?.edited.includes(key)
      ? prev.values[key]
      : extracted[key] || usable(prev?.values[key]) || prefill[key] || NOT_DISCUSSED;
  }
  return { values, raw: { ...prev?.raw, ...raw }, edited: prev?.edited ?? [] };
}

export function editField(form: Form, key: FieldKey, value: string): Form {
  return {
    ...form,
    values: { ...form.values, [key]: value },
    edited: form.edited.includes(key) ? form.edited : [...form.edited, key],
  };
}

export function setAuto(form: Form, key: FieldKey, value: string): Form {
  return form.edited.includes(key) ? form : { ...form, values: { ...form.values, [key]: value } };
}
