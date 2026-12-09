export const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE_RE = /(?:\+?\s?91[\s-]?)?(?:0)?[6-9]\d(?:[\s-]?\d){8}/;

export function normalisePhone(raw: string | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 10) return digits;
  const last10 = digits.slice(-10);
  return /^[6-9]/.test(last10) ? `+91${last10}` : `+${digits}`;
}

export const phoneKey = (p: string) => p.replace(/\D/g, "").slice(-10);

export function findEmail(text: string) {
  return text.match(EMAIL_RE)?.[0].toLowerCase() ?? "";
}

export function findPhone(text: string) {
  const m = text.match(PHONE_RE);
  return m ? normalisePhone(m[0]) : "";
}
