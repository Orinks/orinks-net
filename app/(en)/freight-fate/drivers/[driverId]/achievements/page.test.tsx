import { expect, test, vi } from "vitest";

const { getProfile } = vi.hoisted(() => ({ getProfile: vi.fn() }));
vi.mock("@/lib/freight-fate-online", () => ({
  getFreightFateDriverProfile: getProfile,
  normalizeFreightFateDriverId: (value: string) => value,
}));

import { generateMetadata } from "./page";
import { generateMetadata as translatedMetadata } from "@/app/[lang]/freight-fate/drivers/[driverId]/achievements/page";

test("uses a concise achievement title for a visible driver", async () => {
  getProfile.mockResolvedValue({ driver: { driverId: "road-star-1234", displayName: "Road Star" } });
  const metadata = await generateMetadata({ params: Promise.resolve({ driverId: "road-star-1234" }) });
  expect(metadata.title).toBe("Achievements for Road Star");
  expect((metadata.alternates?.languages as Record<string, string>).ja).toBe("/ja/freight-fate/drivers/road-star-1234/achievements");
});

test("uses the generic unavailable title without leaking an identifier", async () => {
  getProfile.mockResolvedValue(null);
  await expect(generateMetadata({ params: Promise.resolve({ driverId: "private-driver-secret" }) }))
    .resolves.toEqual({ title: "Freight Fate Profile Unavailable" });
  const translated = await translatedMetadata({ params: Promise.resolve({ lang: "es", driverId: "private-driver-secret" }) });
  expect(Object.keys(translated)).toEqual(["title"]);
  expect(JSON.stringify(translated)).not.toContain("private-driver-secret");
});
