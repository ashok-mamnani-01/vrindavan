import { expect, test } from "@playwright/test";

test("booking happy path, 3-night block message, and pending day disabled", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /Advance Booking for 74, Vrindavan/i }),
  ).toBeVisible();

  const heroVideo = page.locator("section#top video");
  await expect(heroVideo).toBeVisible();
  await expect(heroVideo.locator("source")).toHaveAttribute("src", "/media/hero-loop.webm");

  // Navigate to next month so we always have plenty of clean consecutive available days
  const nextMonthBtn = page.getByRole("button", { name: /Go to the Next Month/i });
  await nextMonthBtn.click();

  // Pick day 10 and day 13 (3 nights) -> expect calm 2-night max message, check-in kept
  const day10 = page.locator("td.day-available button").filter({ hasText: /^10$/ }).first();
  const day13 = page.locator("td.day-available button").filter({ hasText: /^13$/ }).first();
  await day10.click();
  await day13.click();

  await expect(page.getByText(/Max 2 nights per booking/i)).toBeVisible();

  // Pick day 12 (2 nights: 10 -> 12)
  const day12 = page.locator("td button").filter({ hasText: /^12$/ }).first();
  await day12.click();
  await expect(page.getByText(/Requesting .* \(2 nights\)/i)).toBeVisible();

  // Fill booking form
  await page.getByLabel(/Full name/i).fill("Playwright Guest");
  await page.getByLabel(/Email/i).fill(`pw-${Date.now()}@example.com`);
  await page.getByLabel(/Phone/i).fill("+91 9876543210");
  await page.getByLabel(/Number of guests/i).fill("4");
  await page.getByLabel(/Who's coming/i).fill("4 family members for the weekend");
  await page.getByLabel(/I understand this is a request/i).check();

  await page.getByRole("button", { name: /Request booking/i }).click();

  // Success panel with VR- reference
  await expect(page.getByText(/Request sent\./i)).toBeVisible();
  await expect(page.getByText(/VR-\d{4}-\d{4}/)).toBeVisible();

  // Reload and verify days 10 and 11 are now pending and not clickable
  await page.reload();
  await page.getByRole("button", { name: /Go to the Next Month/i }).click();
  const pendingDay10 = page.locator("td.day-pending button").filter({ hasText: /^10$/ }).first();
  await expect(pendingDay10).toBeDisabled();
  expect(pageErrors).toEqual([]);
});
