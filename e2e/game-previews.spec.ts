import { expect, test } from "@playwright/test";

for (const path of ["/primeplay-tv", "/saltwake/web"]) {
  test(`${path} lets visitors seek in a preview served without byte ranges`, async ({ page }) => {
    await page.route("**/game-previews/*.mp3", (route) =>
      route.fulfill({ path: "public" + new URL(route.request().url()).pathname, contentType: "audio/mpeg" }),
    );
    await page.goto(path);
    const audio = page.locator("main audio");
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) =>
      el.seekable.length ? el.seekable.end(0) : 0,
    )).toBeGreaterThan(15);
    await expect(audio).toHaveJSProperty("paused", true);
    await audio.focus();
    await page.keyboard.press("Space");
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
    await page.keyboard.press("Space");
    const before = await audio.evaluate((el: HTMLAudioElement) => el.currentTime);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(before + 0.1);
    await expect(audio).toHaveJSProperty("paused", true);
    await page.locator("main summary").press("Enter");
    await expect(page.locator("main details")).toHaveJSProperty("open", true);
  });
}
