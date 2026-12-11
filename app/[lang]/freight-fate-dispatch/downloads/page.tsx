import type { Metadata } from "next";
import { DispatchDownloadsPage } from "@/components/pages/DispatchPage";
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
  const t = getTranslator(lang, "dispatch");
  return {
    title: t("downloads.title"),
    description: t("downloads.description"),
    alternates: languageAlternates("/freight-fate-dispatch/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <DispatchDownloadsPage locale={await pageLocale(params)} />;
}
