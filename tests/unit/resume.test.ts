import { describe, expect, it } from "vitest";
import { describe as summary, experienceYears, parseResume } from "../../src/core/parse/resume";
import { guessMapping, mappingComplete, rowToCandidate } from "../../src/core/parse/columns";
import { SAMPLE_RESUME } from "../fixtures/samples";

const NOW = new Date(2026, 0, 1);

describe("resume parsing", () => {
  it("pulls contact details, sections, years and organisation", () => {
    const r = parseResume(SAMPLE_RESUME, NOW);
    expect(r.name).toBe("Priya Sharma");
    expect(r.email).toBe("priya.sharma@example.com");
    expect(r.phone).toBe("+919876543210");
    expect(r.profile.location).toBe("Ahmedabad");
    expect(r.profile.currentOrg).toBe("Bright Minds Academy");
    expect(r.profile.title).toBe("Communication Trainer");
    expect(r.profile.years).toBe(7);
    expect(r.profile.qualifications).toEqual(["M.A.", "B.Com Hons"]);
    expect(r.profile.skills).toContain("Soft Skills");
    expect(r.profile.certifications).toContain("Train The Trainer");
  });

  it("builds a description from parsed facts only", () => {
    const text = summary(parseResume(SAMPLE_RESUME, NOW).profile);
    expect(text).toMatch(/^7 years of experience\. Currently communication trainer at Bright Minds Academy in Ahmedabad\./);
    expect(text).toContain("Certified in");
    expect(summary({})).toBe("");
  });

  it("merges overlapping date ranges", () => {
    expect(experienceYears("Jan 2020 - Dec 2021\nJun 2021 - Dec 2022", NOW)).toBe(3);
  });

  it("maps spreadsheet headers by name", () => {
    const m = guessMapping(["Candidate Name", "Mobile Number", "Email ID", "Current City", "Total Experience"]);
    expect(mappingComplete(m)).toBe(true);
    const c = rowToCandidate({ "Candidate Name": "Ravi", "Mobile Number": "98765 01234", "Email ID": "R@X.COM", "Current City": "Pune", "Total Experience": "4 years" }, m);
    expect(c).toMatchObject({ name: "Ravi", phone: "+919876501234", email: "r@x.com", profile: { location: "Pune", years: 4 } });
    expect(mappingComplete(guessMapping(["Col A", "Col B"]))).toBe(false);
  });
});
