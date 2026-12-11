import type { Metadata } from "next";
import { UpdatesPage } from "@/components/FreightFateDriverPages";
import { parseUpdatesCursor } from "@/components/FreightFateUpdates";
import { languageAlternates } from "@/lib/i18n/pages";
import { getTranslator } from "@/lib/i18n/messages";

export const metadata: Metadata = {
  title: getTranslator("en", "ff-drivers")("updates.metaTitle"),
  alternates: languageAlternates("/freight-fate/updates"),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  return <UpdatesPage cursor={parseUpdatesCursor((await searchParams).before)} />;
}
