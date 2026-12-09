import { findCities } from "../extract/cities";
import { experience, experienceYears, qualification } from "../extract/normalise";
import type { Profile } from "../types";
import { findEmail, normalisePhone } from "./contact";

export type Column = "name" | "phone" | "email" | "location" | "currentOrg" | "years" | "qualification" | "skills" | "title";

const SYNONYMS: Record<Column, string[]> = {
  name: ["name", "candidate name", "full name", "candidate", "applicant name"],
  phone: ["phone", "mobile", "contact", "contact number", "phone number", "mobile number", "contact no", "mobile no", "phone no", "whatsapp"],
  email: ["email", "email id", "e-mail", "email address", "mail id", "mail"],
  location: ["location", "current location", "city", "current city", "based in"],
  currentOrg: ["current organization", "current organisation", "company", "current company", "employer", "organization", "organisation"],
  years: ["experience", "total experience", "exp", "years of experience", "total exp", "experience (years)"],
  qualification: ["qualification", "education", "degree", "highest qualification"],
  skills: ["skills", "key skills", "skill set"],
  title: ["designation", "title", "role", "current role", "current designation"],
};

const clean = (h: string) => h.toLowerCase().replace(/[^a-z ()]/g, " ").replace(/\s+/g, " ").trim();

export function guessMapping(headers: string[]): Partial<Record<Column, string>> {
  const mapping: Partial<Record<Column, string>> = {};
  for (const [col, names] of Object.entries(SYNONYMS) as [Column, string[]][]) {
    const hit = headers.find((h) => names.includes(clean(h)));
    if (hit) mapping[col] = hit;
  }
  return mapping;
}

export const mappingComplete = (m: Partial<Record<Column, string>>) => Boolean(m.name && (m.phone || m.email));

export const COLUMNS = Object.keys(SYNONYMS) as Column[];

export function rowToCandidate(row: Record<string, unknown>, mapping: Partial<Record<Column, string>>) {
  const get = (c: Column) => (mapping[c] ? String(row[mapping[c]!] ?? "").trim() : "");
  const yearsRaw = get("years");
  const years = /^\d+(\.\d+)?$/.test(yearsRaw) ? Number(yearsRaw) : experienceYears(experience(yearsRaw));
  const profile: Profile = {
    location: findCities(get("location"))[0] ?? (get("location") || undefined),
    currentOrg: get("currentOrg") || undefined,
    title: get("title") || undefined,
    years,
    qualifications: qualification(get("qualification"))?.split(", ") ?? (get("qualification") ? [get("qualification")] : undefined),
    skills: get("skills") ? get("skills").split(/[,;|]/).map((s) => s.trim()).filter(Boolean) : undefined,
  };
  const text = Object.entries(row).map(([k, v]) => `${k}: ${v}`).join("\n");
  return { name: get("name"), phone: normalisePhone(get("phone")), email: findEmail(get("email")), profile, text };
}
