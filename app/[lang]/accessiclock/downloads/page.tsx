import type { Metadata } from "next";
import { AccessiClockDownloadsPage } from "@/components/pages/AppPages";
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
    title: t("downloadsPage.title", { project: "AccessiClock" }),
    alternates: languageAlternates("/accessiclock/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <AccessiClockDownloadsPage locale={await pageLocale(params)} />;
}
