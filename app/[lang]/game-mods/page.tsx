import type { Metadata } from "next";
import { GameModsPage } from "@/components/pages/SitePages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "site-pages");
  return {
    title: t("gameMods.title"),
    alternates: languageAlternates("/game-mods"),
  };
}

export default async function Page({ params }: PageProps) {
  return <GameModsPage locale={await pageLocale(params)} />;
}
