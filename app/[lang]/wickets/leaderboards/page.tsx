import type { Metadata } from "next";
import { WicketsLeaderboardsPage } from "@/components/pages/WicketsLeaderboardsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

// Read per request, as the English page explains.
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "wickets");
  return {
    title: t("boards.title"),
    description: t("boards.description"),
    alternates: languageAlternates("/wickets/leaderboards"),
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const locale = await pageLocale(params);
  return <WicketsLeaderboardsPage locale={locale} search={(await searchParams) ?? {}} />;
}
