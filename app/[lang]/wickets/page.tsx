import type { Metadata } from "next";
import { WicketsPage } from "@/components/pages/WicketsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: "Wicket's",
    description: getTranslator(lang, "wickets")("meta.description"),
    alternates: languageAlternates("/wickets"),
  };
}

export default async function Page({ params }: PageProps) {
  return <WicketsPage locale={await pageLocale(params)} />;
}
