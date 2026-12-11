import type { Metadata } from "next";
import { DriverDirectoryPage } from "@/components/FreightFateDriverPages";
import { languageAlternates } from "@/lib/i18n/pages";
import { getTranslator } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: getTranslator("en", "ff-drivers")("directory.metaTitle"),
  alternates: languageAlternates("/freight-fate/drivers"),
};

// Rendered per request. The data under it is still a one-minute snapshot
// (getFreightFateDriverDirectorySnapshot, with its freshness guard), so this
// costs no extra backend reads. What it removes is the second cache on top:
// as an ISR page the whole HTML was served stale-while-revalidating, so the
// first reader after a quiet spell got a page rendered up to hours earlier
// and heard "None are on duty" with drivers out, or the reverse (live site,
// 2026-09-21: Age 3056 s, x-vercel-cache STALE).
export const dynamic = "force-dynamic";

export default async function FreightFateDriversPage() {
  return <DriverDirectoryPage />;
}
