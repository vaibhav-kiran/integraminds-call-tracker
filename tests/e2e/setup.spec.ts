import { expect, test } from "@playwright/test";

test("phone setup lists every permission step and finishes to the jobs list", async ({ page }) => {
  await page.goto("/#/setup");
  await expect(page.getByRole("heading", { name: "Set up this phone", level: 1 })).toBeVisible();
  for (const step of ["Calls and call log", "Microphone and notifications", "Call audio access (recommended)", "Your phone's call recorder (recommended)"]) {
    await expect(page.getByRole("heading", { name: step })).toBeVisible();
  }
  await page.getByRole("button", { name: "Start using Screening Desk" }).click();
  await expect(page.getByRole("button", { name: "New job" })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("screening-desk:settings") ?? "{}"));
  expect(saved.setupDone).toBe(true);
  expect(saved.explained).toEqual(expect.arrayContaining(["call", "record"]));
});
