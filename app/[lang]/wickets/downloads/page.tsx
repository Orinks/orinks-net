import type { Metadata } from "next";
import { WicketsDownloadsPage } from "@/components/pages/WicketsPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "wickets");
  return {
    title: t("downloads.title"),
    description: t("downloads.description"),
    alternates: languageAlternates("/wickets/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <WicketsDownloadsPage locale={await pageLocale(params)} />;
}
