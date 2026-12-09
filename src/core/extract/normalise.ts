import type { FieldKey } from "../types";
import { findCities } from "./cities";
import { fmt, num, wordsToDigits } from "./numbers";

type Normaliser = (text: string) => string | undefined;

export function experience(text: string): string | undefined {
  const t = wordsToDigits(text);
  const m = t.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s*(?:and)?\s*(\d+)\s*months?)?/i);
  if (m) {
    const months = m[2] ? ` ${m[2]} months` : "";
    return `${fmt(num(m[1]))} ${num(m[1]) === 1 ? "year" : "years"}${months}`;
  }
  const mo = t.match(/(\d+)\s*months?/i);
  if (mo) return `${mo[1]} months`;
  if (/\b(fresher|no experience)\b/i.test(t)) return "Fresher";
  // Relevant-experience replies are often qualitative ("Quite relevant", "All of it").
  const q = t.match(/\b(all of it|entire|completely|fully|mostly|quite|partly|partially|some|not much|none)\b[^.?!]*/i);
  if (q) return q[0].trim().replace(/^./, (c) => c.toUpperCase());
  return undefined;
}

export function experienceYears(value: string | undefined): number | undefined {
  if (!value) return undefined;
  if (/fresher/i.test(value)) return 0;
  const y = value.match(/(\d+(?:\.\d+)?)\s*years?/i);
  const m = value.match(/(\d+)\s*months/i);
  if (!y && !m) return undefined;
  return (y ? num(y[1]) : 0) + (m ? num(m[1]) / 12 : 0);
}

export function ctc(text: string): string | undefined {
  const t = wordsToDigits(text).replace(/(\d)\s+point\s+(\d)/gi, "$1.$2");
  const lakh = t.match(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|lpa|l\b)/i);
  if (lakh) return `${fmt(num(lakh[1]))} LPA`;
  const k = t.match(/(\d+(?:\.\d+)?)\s*(?:k|thousand)\b(?:\s*(?:rupees|rs\.?|inr))?\s*(?:per|a|\/|every)?\s*(month|annum|year)?/i);
  if (k) {
    const monthly = !k[2] || /month/i.test(k[2]);
    return monthly ? `${fmt(num(k[1]))}k per month (${fmt((num(k[1]) * 12) / 100)} LPA)` : `${fmt(num(k[1]) / 100)} LPA`;
  }
  const full = t.match(/(?:rs\.?|₹|inr)?\s*(\d{1,2},\d{2},\d{3}|\d{5,8})/i);
  if (full) {
    const n = num(full[1]);
    return n >= 100000 ? `${fmt(n / 100000)} LPA` : `${fmt(n / 1000)}k per month (${fmt((n * 12) / 100000)} LPA)`;
  }
  if (/\b(negotiable|as per (company|industry) standards?)\b/i.test(t)) return "Negotiable";
  // A bare figure in reply to a CTC question ("Around 15", "7.5") is lakhs per annum in Indian hiring.
  const bare = t.match(/^\D{0,25}?(\d{1,2}(?:\.\d+)?)\D{0,25}$/);
  if (bare && num(bare[1]) >= 1 && num(bare[1]) < 100) return `${fmt(num(bare[1]))} LPA`;
  return undefined;
}

export function noticePeriod(text: string): string | undefined {
  const t = wordsToDigits(text);
  const serving = /\bserving\b/i.test(t);
  const days = t.match(/(\d+)\s*days?/i);
  const months = t.match(/(\d+(?:\.\d+)?)\s*months?/i);
  const weeks = t.match(/(\d+)\s*weeks?/i);
  let period: string | undefined;
  if (/\b(immediate(ly)?|right away|can join (now|tomorrow)|no notice)\b/i.test(t)) period = "Immediate";
  else if (days) period = `${days[1]} days`;
  else if (weeks) period = `${weeks[1]} ${weeks[1] === "1" ? "week" : "weeks"}`;
  else if (months) period = `${fmt(num(months[1]))} ${num(months[1]) === 1 ? "month" : "months"}`;
  const date = t.match(/\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i);
  if (serving) return `Serving notice${period ? `, ${period} left` : ""}${date ? `, last day ${date[1]}` : ""}`;
  if (period) return period;
  if (date) return `Available from ${date[1]}`;
  return undefined;
}

const MODES: [RegExp, string][] = [
  [/\b(wfo|work from office|office|on-?site|offline|in[\s-]?person)\b/i, "WFO"],
  [/\bonline\b/i, "WFH"],
  [/\b(wfh|work from home|remote(ly)?)\b/i, "WFH"],
  [/\bhybrid\b/i, "Hybrid"],
  [/\bfull[\s-]?time\b/i, "Full-time"],
  [/\bpart[\s-]?time\b/i, "Part-time"],
  [/\bcontract(ual)?\b/i, "Contract"],
  [/\bfreelanc(e|er|ing)\b/i, "Freelance"],
];

export function workMode(text: string): string | undefined {
  const found = MODES.filter(([re]) => re.test(text)).map(([, label]) => label);
  return found.length ? found.join(", ") : undefined;
}

export function wfoFlexibility(text: string): string | undefined {
  const t = wordsToDigits(text);
  const days = t.match(/(\d)\s*days?/i);
  if (/\b(not (okay|ok|comfortable|possible|open)|no\b|can't|cannot|won't|only (remote|wfh|work from home))/i.test(t)) return "No";
  if (/\b(yes|yeah|okay|ok|sure|fine|comfortable|open|flexible|no problem|definitely|haan|ha)\b/i.test(t))
    return days ? `Yes, ${days[1]} days a week` : "Yes";
  if (days) return `${days[1]} days a week`;
  return undefined;
}

export function location(text: string): string | undefined {
  return findCities(text)[0];
}

export function preferredLocation(text: string): string | undefined {
  if (/\b(any(where| location| city)|open to relocat|flexible)\b/i.test(text)) {
    const cities = findCities(text);
    return cities.length ? `${cities.join(", ")} (open to relocate)` : "Open to any location";
  }
  const cities = findCities(text);
  return cities.length ? cities.join(", ") : undefined;
}

const QUALIFICATIONS: [RegExp, string][] = [
  [/\bph\.?\s?d\b/i, "PhD"],
  [/\bm\.?\s?b\.?\s?a\b/i, "MBA"],
  [/\bpgdm\b/i, "PGDM"],
  [/\bm\.?\s?tech\b/i, "M.Tech"],
  [/\bb\.?\s?tech\b/i, "B.Tech"],
  [/\bb\.?\s?e\.?(?=[\s,(]|$)/, "B.E."],
  [/\bm\.?\s?com\b/i, "M.Com"],
  [/\bb\.?\s?com\b(\s*\(?hons?\.?\)?|\s+honou?rs)?/i, "B.Com"],
  [/\bm\.?\s?sc\b/i, "M.Sc"],
  [/\bb\.?\s?sc\b/i, "B.Sc"],
  [/\bm\.?\s?c\.?\s?a\b/i, "MCA"],
  [/\bb\.?\s?c\.?\s?a\b/i, "BCA"],
  [/\bb\.?\s?b\.?\s?a\b/i, "BBA"],
  [/\bm\.?\s?ed\b/i, "M.Ed"],
  [/\bb\.?\s?ed\b/i, "B.Ed"],
  [/\b(m\.a\.?|ma in|master of arts|masters? in (english|psychology|economics|history))/i, "M.A."],
  [/\b(b\.a\.?|ba in|bachelor of arts)/i, "B.A."],
  [/\bchartered accountant\b|\bca\b(?= )/, "CA"],
  [/\bdiploma\b/i, "Diploma"],
  [/\b(graduat(e|ion)|bachelor'?s)\b/i, "Graduate"],
  [/\b(post[\s-]?graduat(e|ion)|master'?s)\b/i, "Postgraduate"],
];

export function qualification(text: string): string | undefined {
  const found: [number, string][] = [];
  for (const [re, label] of QUALIFICATIONS) {
    const m = text.match(re);
    if (!m) continue;
    if ((label === "Graduate" || label === "Postgraduate") && found.length) continue;
    found.push([m.index!, label === "B.Com" && m[1] ? "B.Com Hons" : label]);
  }
  const labels = [...new Set(found.sort((a, b) => a[0] - b[0]).map(([, l]) => l))];
  return labels.length ? labels.join(", ") : undefined;
}

export function organisation(text: string): string | undefined {
  if (/\b(freelanc(e|er|ing)|self[\s-]employed|own (business|academy|institute))\b/i.test(text)) return "Freelance";
  if (/\b(not working|unemployed|on a break|career break)\b/i.test(text)) return "Not currently employed";
  const m = text.match(
    /\b(?:at|with|for|in|join(?:ed)?)\s+((?:[A-Z][\w&.'-]*)(?:\s+(?:[A-Z][\w&.'-]*|of|and|&))*)/,
  );
  const name = m?.[1].replace(/\s+(of|and|&)$/, "").trim();
  if (name && !/^(I|The|My|Currently|Yes|No)$/.test(name)) return name;
  // A short direct reply to "Where are you working?" is the organisation itself ("Infosys.", "Bright Minds Academy").
  const short = text.trim().replace(/[.!?]+$/, "");
  if (/^[A-Z][\w&.'-]*(\s+[A-Z&][\w&.'-]*){0,4}$/.test(short) && !/^(I|Yes|No|Okay|Ok|Hello|Sorry)\b/.test(short)) return short;
  return undefined;
}

export function reason(text: string): string | undefined {
  const cleaned = text.replace(/^\s*(so|well|okay|ok|actually|basically|um+|uh+|yeah)[,\s]+/i, "").trim();
  const sentences = cleaned
    .match(/[^.!?]+[.!?]?/g)
    ?.map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= 3 && !/^(okay|ok|alright|thank|thanks|bye|sure)\b/i.test(s));
  if (!sentences?.length) return undefined;
  const out = sentences.slice(0, 2).join(" ");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export const NORMALISERS: Partial<Record<FieldKey, Normaliser>> = {
  currentOrg: organisation,
  totalExp: experience,
  relevantExp: experience,
  qualification,
  currentLocation: location,
  currentCtc: ctc,
  expectedCtc: ctc,
  preferredLocation,
  noticePeriod,
  workMode,
  wfoFlexibility,
  reasonForChange: reason,
};
