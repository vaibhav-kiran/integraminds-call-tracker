import { findCities } from "../extract/cities";
import { qualification } from "../extract/normalise";
import type { Profile } from "../types";
import { EMAIL_RE, findEmail, findPhone } from "./contact";

type Section = "experience" | "education" | "skills" | "certifications" | "other";

const HEADINGS: [RegExp, Section][] = [
  [/^(work |professional |employment |teaching |training )?(experience|history|employment)( details| history)?$/i, "experience"],
  [/^(education(al)?|academic)( qualifications?| background| details)?$|^qualifications?$/i, "education"],
  [/^(key |core |technical |professional )?(skills|competencies|expertise)( set)?$/i, "skills"],
  [/^(certifications?|certificates|trainings?( attended)?|courses)$/i, "certifications"],
  [/^(summary|profile|objective|career objective|projects|achievements|languages|personal (details|information)|hobbies|declaration|references|awards)$/i, "other"],
];

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";
const DATE = `(?:(${MONTHS})[a-z]*\\.?\\s*'?|(\\d{1,2})[/-])?(\\d{4}|'\\d{2})`;
const RANGE_RE = new RegExp(`${DATE}\\s*(?:-|–|—|to|till)\\s*(?:(present|current|till date|now|date)|${DATE})`, "gi");
const ORG_HINT = /\b(pvt|private|ltd|limited|llp|inc|corp|technologies|solutions|services|institute|university|college|school|academy|foundation|group|consult|bank|labs?|systems|global|international|india)\b/i;
const ROLE_HINT = /\b(trainer|teacher|faculty|lecturer|professor|coach|facilitator|instructor|engineer|developer|manager|analyst|consultant|executive|associate|lead|head|specialist|designer|tutor|mentor)\b/i;

const monthIndex = (m?: string) => (m ? MONTHS.split("|").findIndex((x) => m.toLowerCase().startsWith(x.slice(0, 3))) : -1);
const toYear = (y: string) => (y.startsWith("'") ? 2000 + Number(y.slice(1)) : Number(y));

function monthsOf(m: string | undefined, n: string | undefined, y: string, end: boolean) {
  const idx = m ? monthIndex(m) : n ? Number(n) - 1 : end ? 11 : 0;
  return toYear(y) * 12 + Math.max(0, idx);
}

export function experienceYears(text: string, now = new Date()): number | undefined {
  const nowMonths = now.getFullYear() * 12 + now.getMonth();
  const spans: [number, number][] = [];
  for (const m of text.matchAll(RANGE_RE)) {
    const start = monthsOf(m[1], m[2], m[3], false);
    const end = m[4] ? nowMonths : monthsOf(m[5], m[6], m[7], true);
    if (end > start && start > 1960 * 12 && end <= nowMonths + 1) spans.push([start, Math.min(end, nowMonths)]);
  }
  if (spans.length) {
    spans.sort((a, b) => a[0] - b[0]);
    let total = 0;
    let [curStart, curEnd] = spans[0];
    for (const [s, e] of spans.slice(1)) {
      if (s <= curEnd) curEnd = Math.max(curEnd, e);
      else {
        total += curEnd - curStart;
        [curStart, curEnd] = [s, e];
      }
    }
    total += curEnd - curStart;
    return Math.round(total / 6) / 2;
  }
  const stated = text.match(/(\d+(?:\.\d+)?)\s*\+?\s*years? of (?:\w+\s){0,3}experience/i);
  return stated ? Number(stated[1]) : undefined;
}

function splitSections(lines: string[]) {
  const sections: Record<Section, string[]> = { experience: [], education: [], skills: [], certifications: [], other: [] };
  let current: Section = "other";
  for (const line of lines) {
    const bare = line.replace(/[:\-–_|•*#]+$/g, "").replace(/^[\s•*#\d.]+/, "").trim();
    const heading = bare.split(/\s+/).length <= 4 ? HEADINGS.find(([re]) => re.test(bare)) : undefined;
    if (heading) current = heading[1];
    else sections[current].push(line);
  }
  return sections;
}

const listItems = (lines: string[]) =>
  [...new Set(lines.flatMap((l) => l.split(/[,•|;·●▪]| {2,}/)).map((s) => s.replace(/^[-*\s]+/, "").trim()).filter((s) => s.length > 1 && s.length < 60))];

function latestRole(lines: string[]) {
  const entries = lines.slice(0, 6).map((l) => l.replace(RANGE_RE, "").replace(/[()]/g, "").trim()).filter(Boolean);
  let org: string | undefined;
  let title: string | undefined;
  for (const line of entries) {
    const at = line.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
    if (at) return { title: at[1].trim(), org: at[2].replace(/[,|–-].*$/, "").trim() };
    for (const part of line.split(/\s*[|,–—]\s*|\s+-\s+/)) {
      if (!org && ORG_HINT.test(part)) org = part.trim();
      else if (!title && ROLE_HINT.test(part)) title = part.trim();
    }
    if (org && title) break;
  }
  if (!org && /\bfreelanc/i.test(entries.join(" "))) org = "Freelance";
  return { org, title };
}

function guessName(lines: string[]) {
  for (const line of lines.slice(0, 5)) {
    const clean = line.replace(/^(name\s*[:-]\s*)/i, "").trim();
    if (EMAIL_RE.test(clean) || /\d{3}/.test(clean) || /resume|curriculum|vitae|\bcv\b/i.test(clean)) continue;
    const words = clean.split(/\s+/);
    if (words.length >= 1 && words.length <= 5 && /^[A-Za-z .'-]+$/.test(clean)) {
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
    }
  }
  return "";
}

interface ParsedResume {
  name: string;
  phone: string;
  email: string;
  profile: Profile;
}

export function parseResume(text: string, now = new Date()): ParsedResume {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sections = splitSections(lines);
  const { org, title } = latestRole(sections.experience);
  const quals = qualification(sections.education.join(" ") || text);
  const header = lines.slice(0, 12).join(" ");
  return {
    name: guessName(lines),
    phone: findPhone(text),
    email: findEmail(text),
    profile: {
      location: findCities(header)[0] ?? findCities(text)[0],
      currentOrg: org,
      title,
      years: experienceYears(sections.experience.join("\n") || text, now),
      qualifications: quals?.split(", "),
      skills: listItems(sections.skills),
      certifications: listItems(sections.certifications),
    },
  };
}

export function describe(p: Profile): string {
  const sentence = (s: string) => (s.endsWith(".") ? s : `${s}.`);
  const parts: string[] = [];
  if (p.years !== undefined) parts.push(`${p.years} ${p.years === 1 ? "year" : "years"} of experience.`);
  const now = [p.title && `Currently ${p.title.toLowerCase()}`, p.currentOrg && (p.title ? `at ${p.currentOrg}` : `Currently at ${p.currentOrg}`), p.location && `in ${p.location}`]
    .filter(Boolean)
    .join(" ");
  if (now) parts.push(`${now.startsWith("in ") ? `Based ${now}` : now}.`);
  if (p.qualifications?.length) parts.push(sentence(p.qualifications.join(", ")));
  if (p.certifications?.length) parts.push(`Certified in ${p.certifications.slice(0, 3).join(", ")}.`);
  if (p.skills?.length) parts.push(`Skills: ${p.skills.slice(0, 5).join(", ")}.`);
  return parts.join(" ");
}
