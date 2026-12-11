import type { Metadata } from "next";
import { FreightFateCarriersPage } from "@/components/pages/FreightFateCarriers";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "carriers");
  return {
    title: t("meta.title"),
    description: t("meta.description"),
    alternates: languageAlternates("/freight-fate/carriers"),
  };
}

export default async function Page({ params }: PageProps) {
  return <FreightFateCarriersPage locale={await pageLocale(params)} />;
}
