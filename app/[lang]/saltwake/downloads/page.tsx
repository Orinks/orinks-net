import type { Metadata } from "next";
import { SaltwakeDownloadsPage } from "@/components/pages/SaltwakePage";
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
    title: getTranslator(lang, "projects")("downloadsPage.title", { project: "Saltwake" }),
    alternates: languageAlternates("/saltwake/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <SaltwakeDownloadsPage locale={await pageLocale(params)} />;
}
