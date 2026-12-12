import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const fixture = (name: string) => new URL(`../fixtures/${name}`, import.meta.url).pathname;

async function createJob(page: Page) {
  await page.getByRole("button", { name: "New job" }).click();
  await page.getByLabel("Job title").fill("Communication Trainer");
  await page.getByLabel("Domain tag").fill("Soft Skills Trainer");
  await page.getByLabel("Must-have skills").fill("soft skills, corporate training, excel");
  await page.getByLabel("Must-have skills").press("Enter");
  await page.getByLabel("Minimum years of experience").fill("5");
  await page.getByRole("button", { name: "Create job" }).click();
  await expect(page.getByRole("heading", { name: "Communication Trainer", level: 1 })).toBeVisible();
}

async function upload(page: Page) {
  await page.getByRole("button", { name: "Upload" }).click();
  await page.getByLabel("Choose files").setInputFiles(
    ["candidates.csv", "candidates.xlsx", "priya-sharma.pdf", "sunil-mehta.docx", "odd-headers.csv"].map(fixture),
  );
  const dialog = page.getByRole("dialog", { name: "Upload candidates" });
  await expect(dialog.getByText("Duplicate: Same phone as Ravi Kumar")).toBeVisible();
  for (const name of ["Ravi Kumar", "Anita Desai", "Farhan Ali", "Priya Sharma", "Sunil Mehta"]) {
    await expect(dialog.getByText(name, { exact: true })).toBeVisible();
  }
  await dialog.getByRole("combobox", { name: "Name", exact: true }).selectOption("Person");
  await dialog.getByRole("combobox", { name: "Phone", exact: true }).selectOption("Cell");
  await dialog.getByRole("combobox", { name: "Location", exact: true }).selectOption("Town");
  await dialog.getByRole("button", { name: "Use these columns" }).click();
  await expect(dialog.getByText("Meera Iyer")).toBeVisible();
  await dialog.getByRole("button", { name: "Add 6 candidates" }).click();
  await expect(dialog).toBeHidden();
}

async function callAndAnswer(page: Page, fields: string[], firstCall = false) {
  await page.getByRole("button", { name: "Call", exact: true }).click();
  if (firstCall) {
    for (const title of ["Calling from your SIM", "Recording on speaker"]) {
      await page.getByRole("dialog", { name: title }).getByRole("button", { name: "Continue" }).click();
    }
  }
  await expect(page.getByText("Tap each question as you ask it")).toBeVisible();
  await expect(page.getByText("Recording on")).toBeVisible();
  for (const q of fields) {
    await page.clock.fastForward(15_000);
    await page.getByRole("button", { name: q }).click();
    await expect(page.getByRole("button", { name: q })).toHaveAttribute("aria-pressed", "true");
  }
  await page.clock.fastForward(15_000);
  await page.getByRole("button", { name: "End call" }).click();
}

test("full screening journey with fake call and transcript", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await createJob(page);
  await upload(page);

  await expect(page.locator("a[href^='#/candidate/']")).toHaveCount(6);
  await page.getByRole("link", { name: /Priya Sharma/ }).click();
  await expect(page.getByLabel("Description")).toHaveValue(/Bright Minds Academy/);
  await expect(page.locator("#f-currentLocation")).toHaveValue("Ahmedabad");

  const asked = [
    "Where are you working currently?",
    "What is your total experience?",
    "How much of it is relevant to this role?",
    "What is your current CTC?",
    "What CTC are you expecting?",
    "What is your notice period?",
    "Are you open to working from office?",
    "Why are you looking for a change?",
  ];
  await callAndAnswer(page, asked, true);

  await expect(page.getByRole("img", { name: /Overall: \d/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#f-currentOrg")).toHaveValue("Bright Minds Academy");
  await expect(page.locator("#f-totalExp")).toHaveValue("7 years");
  await expect(page.locator("#f-relevantExp")).toHaveValue("5 years");
  await expect(page.locator("#f-currentCtc")).toHaveValue("6.5 LPA");
  await expect(page.locator("#f-expectedCtc")).toHaveValue("8 LPA");
  await expect(page.locator("#f-noticePeriod")).toHaveValue("30 days");
  await expect(page.locator("#f-wfoFlexibility")).toHaveValue("Yes, 3 days a week");
  await expect(page.locator("#f-workMode")).toHaveValue("Not discussed");
  await expect(page.locator("#f-preferredLocation")).toHaveValue("Not discussed");
  await expect(page.getByText("Called by Test recruiter")).toBeVisible();
  await expect(page.getByText(/words\/min/)).toBeVisible();
  await expect(page.getByText(/Matched: soft skills, corporate training\. Missing: excel/)).toBeVisible();

  await page.getByRole("button", { name: "Copy note" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  const note = await page.evaluate(() => navigator.clipboard.readText());
  const lines = note.split("\n");
  expect(lines[0]).toBe("*Candidate - SOFT SKILLS TRAINER*");
  expect(lines[1]).toBe("");
  expect(lines).toContain("*Name:* Priya Sharma");
  expect(lines).toContain("*Current CTC:* 6.5 LPA");
  expect(lines).toContain("*Work Mode:* Not discussed");
  expect(lines.at(-1)).toMatch(/^\*Current Status:\* PHONE SCREENED - (SHORTLISTED|ON HOLD|NOT SHORTLISTED)$/);
  expect(lines).toHaveLength(19);

  await page.locator("#f-expectedCtc").fill("9 LPA");
  await page.locator("#f-expectedCtc").blur();
  await expect(page.getByText("Edited")).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("not_shortlisted");
  await callAndAnswer(page, ["What CTC are you expecting?"]);
  await expect(page.getByRole("img", { name: /Overall: \d/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#f-expectedCtc")).toHaveValue("9 LPA");
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("not_shortlisted");

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("link", { name: /Ravi Kumar/ }).click();
  await page.evaluate(() => localStorage.setItem("fake:callSeconds", "12"));
  await callAndAnswer(page, []);
  await expect(page.getByText("Not connected", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("on_hold");
  await expect(page.locator("#f-screeningComments")).toHaveValue("Call not connected");
  await page.evaluate(() => localStorage.removeItem("fake:callSeconds"));

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("tab", { name: "Ranking" }).click();
  const ranking = page.getByRole("list", { name: "Ranking" }).getByRole("listitem");
  await expect(ranking.first()).toContainText("Priya Sharma");
  await expect(ranking.first()).toContainText("1");
  await expect(ranking.filter({ hasText: "Ravi Kumar" })).toContainText("Unranked");

  await page.getByRole("tab", { name: "Candidates" }).click();
  await page.getByLabel("Filter by status").selectOption("on_hold");
  await expect(page.locator("a[href^='#/candidate/']")).toHaveCount(1);

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();

  await page.getByRole("button", { name: "Settings" }).click();
  const downloads: string[] = [];
  page.on("download", async (d) => downloads.push(readFileSync(await d.path()).toString()));
  await page.getByRole("button", { name: "Export" }).click();
  await expect.poll(() => downloads.length).toBe(2);
  const json = downloads.find((d) => d.startsWith("{"))!;
  const csv = downloads.find((d) => !d.startsWith("{"))!;
  expect(csv.split("\n")[1]).toContain("Priya Sharma");
  expect(JSON.parse(json).candidates).toHaveLength(6);

  const fresh = await page.context().browser()!.newPage();
  await fresh.goto(page.url().replace(/#.*/, "#/settings"));
  await fresh.getByLabel("Import backup").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(json) });
  await expect(fresh.getByText("Imported 1 jobs.")).toBeVisible();
  await fresh.goto(page.url().replace(/#.*/, "#/"));
  await expect(fresh.getByText("6 candidates")).toBeVisible();
});
