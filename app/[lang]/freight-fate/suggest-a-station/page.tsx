import type { Metadata } from "next";
import { FreightFateSuggestAStation } from "@/components/pages/FreightFateSuggestAStation";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "stations")("meta.title"),
    alternates: languageAlternates("/freight-fate/suggest-a-station"),
  };
}

export default async function Page({ params }: PageProps) {
  return <FreightFateSuggestAStation locale={await pageLocale(params)} />;
}
