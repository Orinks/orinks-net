import { expect, test } from "@playwright/test";

for (const [path, title, quote] of [
  ["/primeplay-tv", "PrimePlay TV trailer (18 seconds)", "Outride the pack"],
  ["/saltwake/web", "Saltwake trailer (33 seconds)", "The water keeps score"],
]) {
  test(`${path} has a paused Spawn trailer with captions and a keyboard transcript`, async ({ page }) => {
    await page.goto(path);
    const video = page.getByLabel(title);
    await expect(video).toHaveAttribute("src", /^https:\/\/spawnfile\.io\/.*\.mp4$/);
    await expect(video).toHaveJSProperty("controls", true);
    await expect(video).toHaveJSProperty("paused", true);
    await expect(video.locator('track[kind="captions"]')).toHaveAttribute("srclang", "en");
    await expect(page.locator("main audio")).toHaveCount(0);
    await page.getByText("Trailer transcript").press("Enter");
    await expect(page.locator("main details").getByText(quote, { exact: false })).toBeVisible();
  });
}
