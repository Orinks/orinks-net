import type { Metadata } from "next";
import { AfterHoursPage } from "@/components/pages/Channel3000Pages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: "After Hours",
    description: getTranslator(lang, "after-hours")("meta.description"),
    alternates: languageAlternates("/channel-3000/after-hours"),
  };
}

export default async function Page({ params }: PageProps) {
  return <AfterHoursPage locale={await pageLocale(params)} />;
}
