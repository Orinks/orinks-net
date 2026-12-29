import { describe, expect, test, vi } from "vitest";
import type { ConvexHttpClient } from "convex/browser";
import { site } from "@/lib/site";
import { LOCALES } from "@/lib/i18n/locales";
import { GAME_PATTERN } from "@/convex/games";
import { convexStores } from "./stores";

describe("starting a connection", () => {
  test("the address the game opens names the game beside the code", async () => {
    const mutation = vi.fn().mockResolvedValue({ deviceCode: "d".repeat(64), userCode: "WKQR-3468", expiresIn: 600 });
    const stores = convexStores({
      client: { mutation, query: vi.fn() } as unknown as ConvexHttpClient,
      secret: "s",
      game: "wickets",
      connectUrl: "https://orinks.net/connect",
    });
    const started = await stores.accounts.startActivation({ clientKey: "203.0.113.5" });
    expect(started).toMatchObject({
      user_code: "WKQR-3468",
      verify_url: "https://orinks.net/connect",
      verify_url_complete: "https://orinks.net/connect?code=WKQR-3468&game=wickets",
    });
  });

  test("the longest address the site can build stays under the game's 300-character limit", async () => {
    const longestPrefix = LOCALES.map(({ id }) => (id === "en" ? "" : `/${id}`)).sort((a, b) => b.length - a.length)[0];
    const longestGame = "g".repeat(32);
    expect(GAME_PATTERN.test(longestGame)).toBe(true);
    expect(GAME_PATTERN.test(`${longestGame}g`)).toBe(false);
    const mutation = vi.fn().mockResolvedValue({ deviceCode: "d".repeat(64), userCode: "WKQR-3468", expiresIn: 600 });
    const stores = convexStores({
      client: { mutation, query: vi.fn() } as unknown as ConvexHttpClient,
      secret: "s",
      game: longestGame,
      connectUrl: `https://www.${site.url.replace("https://", "")}${longestPrefix}/connect`,
    });
    const started = await stores.accounts.startActivation({ clientKey: "203.0.113.5" });
    expect(started.verify_url_complete!.length).toBeLessThan(300);
    expect(started.verify_url_complete).not.toMatch(/\s/);
  });
});
