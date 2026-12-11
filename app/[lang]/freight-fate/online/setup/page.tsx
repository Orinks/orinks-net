import type { Metadata } from "next";
import { FreightFateSetupPage } from "@/components/pages/FreightFateOnlinePages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "online")("meta.setupTitle"),
    alternates: languageAlternates("/freight-fate/online/setup"),
  };
}

export default async function Page({ params }: PageProps) {
  return <FreightFateSetupPage locale={await pageLocale(params)} />;
}
