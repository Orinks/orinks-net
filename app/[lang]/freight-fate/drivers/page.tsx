import type { Metadata } from "next";
import { DriverDirectoryPage } from "@/components/FreightFateDriverPages";
import { languageAlternates } from "@/lib/i18n/pages";
import { getTranslator } from "@/lib/i18n/messages";
import { pageLocale } from "@/lib/i18n/route";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await pageLocale(params);
  return {
    title: getTranslator(locale, "ff-drivers")("directory.metaTitle"),
    alternates: languageAlternates("/freight-fate/drivers"),
  };
}

// Per request, like the English page: see the note there.
export const dynamic = "force-dynamic";

export default async function Page({ params }: Props) {
  return <DriverDirectoryPage locale={await pageLocale(params)} />;
}
