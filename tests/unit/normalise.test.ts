import { describe, expect, it } from "vitest";
import * as n from "../../src/core/extract/normalise";

describe("normalisers", () => {
  it("reads CTC in lakh, k per month and full numbers", () => {
    expect(n.ctc("My current CTC is 6.5 lakh per annum")).toBe("6.5 LPA");
    expect(n.ctc("around 8 LPA")).toBe("8 LPA");
    expect(n.ctc("I get 45k per month")).toBe("45k per month (5.4 LPA)");
    expect(n.ctc("five lakh")).toBe("5 LPA");
    expect(n.ctc("6,00,000 per year")).toBe("6 LPA");
    expect(n.ctc("I would rather not say")).toBeUndefined();
  });

  it("reads notice periods", () => {
    expect(n.noticePeriod("I can join immediately")).toBe("Immediate");
    expect(n.noticePeriod("notice period is 30 days")).toBe("30 days");
    expect(n.noticePeriod("one month")).toBe("1 month");
    expect(n.noticePeriod("I am serving notice, 15 days left")).toBe("Serving notice, 15 days left");
    expect(n.noticePeriod("hmm let me think")).toBeUndefined();
  });

  it("reads experience", () => {
    expect(n.experience("I have seven years of total experience")).toBe("7 years");
    expect(n.experience("3 years and 6 months")).toBe("3 years 6 months");
    expect(n.experience("about 8 months")).toBe("8 months");
    expect(n.experienceYears("3 years 6 months")).toBe(3.5);
    expect(n.experience("not sure")).toBeUndefined();
  });

  it("reads work mode and WFO flexibility", () => {
    expect(n.workMode("full-time role, hybrid would be ideal")).toBe("Hybrid, Full-time");
    expect(n.workMode("I freelance on contract")).toBe("Contract, Freelance");
    expect(n.wfoFlexibility("Yes, okay to work from office three days a week")).toBe("Yes, 3 days a week");
    expect(n.wfoFlexibility("No, I can only do remote")).toBe("No");
  });

  it("reads locations against the bundled city list", () => {
    expect(n.location("I am based in Bangalore")).toBe("Bengaluru");
    expect(n.preferredLocation("I would prefer Ahmedabad or Pune")).toBe("Ahmedabad, Pune");
    expect(n.preferredLocation("anywhere is fine")).toBe("Open to any location");
    expect(n.location("somewhere near the sea")).toBeUndefined();
  });

  it("reads qualifications, organisations and reasons", () => {
    expect(n.qualification("M.A. in English and a B.Com Hons")).toBe("M.A., B.Com Hons");
    expect(n.qualification("MBA from IIM")).toBe("MBA");
    expect(n.organisation("working with Bright Minds Academy as a trainer")).toBe("Bright Minds Academy");
    expect(n.organisation("I am a freelancer")).toBe("Freelance");
    expect(n.organisation("yes")).toBeUndefined();
    expect(n.reason("So I want to grow. My role is small. Third thing.")).toBe("I want to grow. My role is small.");
  });
});
