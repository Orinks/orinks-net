import type { Metadata } from "next";
import { FreightFateDownloadsPage } from "@/components/pages/FreightFateDownloadsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

// Same window as the English page, which explains it.
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "downloads")("meta.title"),
    alternates: languageAlternates("/freight-fate/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <FreightFateDownloadsPage locale={await pageLocale(params)} />;
}
