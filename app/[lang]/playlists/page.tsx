import type { Metadata } from "next";
import { PlaylistsPage } from "@/components/pages/PlaylistsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const revalidate = 1800;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "site-pages");
  return {
    title: t("playlists.title"),
    alternates: languageAlternates("/playlists"),
  };
}

export default async function Page({ params }: PageProps) {
  return <PlaylistsPage locale={await pageLocale(params)} />;
}
