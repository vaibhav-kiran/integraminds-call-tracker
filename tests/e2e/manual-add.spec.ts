import { expect, test } from "@playwright/test";

test("add a candidate manually, with duplicate check", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New job" }).click();
  await page.getByLabel("Job title").fill("Trainer");
  await page.getByLabel("Domain tag").fill("Soft Skills Trainer");
  await page.getByRole("button", { name: "Create job" }).click();

  const add = async (name: string, phone: string) => {
    await page.getByRole("button", { name: "Add manually" }).click();
    const dialog = page.getByRole("dialog", { name: "Add candidate" });
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Phone").fill(phone);
    await dialog.getByLabel("Current location").fill("Bangalore");
    await dialog.getByLabel("Total experience (years)").fill("6");
    await dialog.getByLabel("Qualification").fill("MBA");
    await dialog.getByRole("button", { name: "Add candidate" }).click();
    return dialog;
  };

  const first = await add("Kavya Nair", "98450 12345");
  await expect(first).toBeHidden();
  await expect(page.getByRole("link", { name: /Kavya Nair/ })).toContainText("Bengaluru · 6 yrs");

  const second = await add("Kavya N", "+91 9845012345");
  await expect(second.getByRole("alert")).toContainText("Same phone as Kavya Nair");
  await second.getByRole("button", { name: "Add anyway" }).click();
  await expect(second).toBeHidden();
  await expect(page.locator("a[href^='#/candidate/']")).toHaveCount(2);

  await page.getByRole("link", { name: /Kavya Nair/ }).click();
  await expect(page.locator("#f-contact")).toHaveValue("+919845012345");
  await expect(page.locator("#f-qualification")).toHaveValue("MBA");
  await expect(page.getByLabel("Description")).toHaveValue("6 years of experience. Based in Bengaluru. MBA.");
});
