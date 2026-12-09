import { expect, test, type Page } from "@playwright/test";

const fixture = (name: string) => new URL(`../fixtures/${name}`, import.meta.url).pathname;

function tinyWav() {
  const n = 800;
  const b = Buffer.alloc(44 + n, 128);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  return b;
}

async function setup(page: Page) {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "New job" }).click();
  await page.getByLabel("Job title").fill("Communication Trainer");
  await page.getByLabel("Domain tag").fill("Soft Skills Trainer");
  await page.getByLabel("Must-have skills").fill("soft skills, corporate training");
  await page.getByLabel("Must-have skills").press("Enter");
  await page.getByLabel("Minimum years of experience").fill("5");
  await page.getByRole("button", { name: "Create job" }).click();
  await expect(page.getByRole("heading", { name: "Communication Trainer", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Upload" }).click();
  await page.getByLabel("Choose files").setInputFiles(fixture("candidates.csv"));
  const dialog = page.getByRole("dialog", { name: "Upload candidates" });
  await dialog.getByRole("button", { name: /^Add \d+ candidates$/ }).click();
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
  for (const q of fields) {
    await page.clock.fastForward(15_000);
    await page.getByRole("button", { name: q }).click();
    await expect(page.getByRole("button", { name: q })).toHaveAttribute("aria-pressed", "true");
  }
  await page.clock.fastForward(15_000);
  await page.getByRole("button", { name: "End call" }).click();
}

const overallRing = (page: Page) => page.getByRole("img", { name: /Overall: \d/ });

test("connected call without a recording can be attached manually and scored", async ({ page }) => {
  await setup(page);
  await page.getByRole("link", { name: /Ravi Kumar/ }).click();
  await page.evaluate(() => localStorage.setItem("fake:noRecording", "1"));
  await callAndAnswer(page, ["What is your total experience?", "What is your notice period?"], true);
  await expect(page.getByText("No recording was found for this call.")).toBeVisible();
  await page.evaluate(() => localStorage.removeItem("fake:noRecording"));
  await expect(overallRing(page)).toBeHidden();
  await page.getByLabel("Attach recording").setInputFiles({ name: "call.wav", mimeType: "audio/wav", buffer: tinyWav() });

  await expect(overallRing(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("No recording was found for this call.")).toBeHidden();
  await expect(page.locator("#f-noticePeriod")).toHaveValue("30 days");
  await expect(page.locator("#f-totalExp")).toHaveValue("7 years");
});

test("missed follow-up call keeps the earlier score and rank", async ({ page }) => {
  await setup(page);
  await page.getByRole("link", { name: /Anita Desai/ }).click();
  await callAndAnswer(page, ["What is your total experience?", "What is your current CTC?"], true);
  await expect(overallRing(page)).toBeVisible({ timeout: 15_000 });

  await page.evaluate(() => localStorage.setItem("fake:callSeconds", "12"));
  await callAndAnswer(page, []);
  await expect(page.getByText("Not connected", { exact: false }).first()).toBeVisible();
  await page.evaluate(() => localStorage.removeItem("fake:callSeconds"));
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toHaveValue("on_hold");
  await expect(page.locator("#f-currentCtc")).toHaveValue("6.5 LPA");

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("tab", { name: "Ranking" }).click();
  const anita = page.getByRole("list", { name: "Ranking" }).getByRole("listitem").filter({ hasText: "Anita Desai" });
  await expect(anita).toHaveText(/^\s*1\s*Anita Desai/);
  await expect(anita).not.toContainText("Unranked");
  await expect(anita).toContainText(/\d\.\d/);
});

test("call with no question markers still produces an evaluation", async ({ page }) => {
  await setup(page);
  await page.getByRole("link", { name: /Ravi Kumar/ }).click();
  await callAndAnswer(page, [], true);

  await expect(overallRing(page)).toBeVisible({ timeout: 15_000 });
  for (const id of ["currentCtc", "expectedCtc", "noticePeriod", "workMode", "reasonForChange"]) {
    await expect(page.locator(`#f-${id}`)).toHaveValue("Not discussed");
  }
});

test("call where Android silenced the microphone says so and goes On Hold", async ({ page }) => {
  await setup(page);
  await page.getByRole("link", { name: /Ravi Kumar/ }).click();
  await page.evaluate(() => {
    localStorage.setItem("fake:callSeconds", "120");
    localStorage.setItem("fake:silentSeconds", "110");
  });
  await callAndAnswer(page, ["What is your notice period?"], true);
  await expect(page.getByText(/This phone blocks apps from recording calls/)).toBeVisible();
  await expect(page.getByLabel("Call recording")).toBeHidden();
  await expect(overallRing(page)).toBeHidden();
});

test("after a blocked call the app switches to the phone's own recorder and scores its file", async ({ page }) => {
  await setup(page);
  await page.getByRole("link", { name: /Ravi Kumar/ }).click();
  await page.evaluate(() => {
    localStorage.setItem("fake:callSeconds", "120");
    localStorage.setItem("fake:silentSeconds", "110");
  });
  await callAndAnswer(page, ["What is your notice period?"], true);
  await expect(page.getByText(/This phone blocks apps from recording calls/)).toBeVisible();

  // The recruiter sets up the dialer's recorder folder (folder picking itself is native-only).
  await page.evaluate(() => {
    localStorage.removeItem("fake:silentSeconds");
    const key = "screening-desk:settings";
    const s = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ ...s, recorderFolder: { uri: "content://fake", name: "Call" } }));
  });
  await page.reload();
  await page.clock.install();
  await page.getByRole("button", { name: "Call", exact: true }).click();
  await expect(page.getByText("Tap Record on your phone's call screen")).toBeVisible();
  await expect(page.getByText("Recording on · keep speaker on")).toBeHidden();
  for (const q of ["What is your total experience?", "What is your notice period?"]) {
    await page.clock.fastForward(15_000);
    await page.getByRole("button", { name: q }).click();
  }
  await page.clock.fastForward(15_000);
  await page.getByRole("button", { name: "End call" }).click();
  await expect(overallRing(page)).toBeVisible();
  await page.goto("/#/settings");
  await expect(page.getByText(/This phone blocks apps from recording calls \(the app heard only silence\)/)).toBeVisible();
});
