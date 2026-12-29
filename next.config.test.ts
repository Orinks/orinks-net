import { describe, expect, test } from "vitest";
import { LOCALES } from "@/lib/i18n/locales";
import nextConfig, { presenceRewrites } from "./next.config";

describe("presenceRewrites", () => {
  test("sends only the game's authenticated presence calls to the deployment's HTTP router", () => {
    expect(presenceRewrites("https://flexible-cod-674.convex.cloud")).toEqual([
      {
        source: "/api/freight-fate/presence",
        has: [{ type: "header", key: "authorization" }],
        destination: "https://flexible-cod-674.convex.site/freight-fate/presence",
      },
    ]);
  });

  test("leaves the Next route answering when there is no cloud deployment to point at", () => {
    expect(presenceRewrites(undefined)).toEqual([]);
    expect(presenceRewrites("http://127.0.0.1:3210")).toEqual([]);
  });
});

describe("/connect", () => {
  test("leads to the Connect a game page in every language", async () => {
    const redirects = await nextConfig.redirects!();
    for (const { id } of LOCALES) {
      const prefix = id === "en" ? "" : `/${id}`;
      expect(redirects).toContainEqual({
        source: `${prefix}/connect`,
        destination: `${prefix}/games/connect`,
        permanent: false,
      });
    }
  });
});

describe("/activate", () => {
  test("leads straight to the Connect a game page with the Freight Fate hint, in every language", async () => {
    const redirects = await nextConfig.redirects!();
    for (const { id } of LOCALES) {
      const prefix = id === "en" ? "" : `/${id}`;
      expect(redirects).toContainEqual({
        source: `${prefix}/activate`,
        destination: `${prefix}/games/connect?game=freight-fate`,
        permanent: false,
      });
    }
  });
});
