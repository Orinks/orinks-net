import type { Metadata } from "next";
import { AccessiSkyDownloadsPage } from "@/components/pages/AppPages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "projects");
  return {
    title: t("downloadsPage.title", { project: "AccessiSky" }),
    alternates: languageAlternates("/accessisky/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <AccessiSkyDownloadsPage locale={await pageLocale(params)} />;
}
