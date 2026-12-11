import type { Metadata } from "next";
import { GamesPage } from "@/components/pages/GamesPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "games")("meta.title"),
    alternates: languageAlternates("/games"),
  };
}

export default async function Page({ params }: PageProps) {
  return <GamesPage locale={await pageLocale(params)} />;
}
