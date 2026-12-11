import type { Metadata } from "next";
import { DispatchPage } from "@/components/pages/DispatchPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";
import { freightFateDispatch as project } from "@/lib/site";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: project.title,
    description: getTranslator(lang, "dispatch")("summary"),
    alternates: languageAlternates("/freight-fate-dispatch"),
  };
}

export default async function Page({ params }: PageProps) {
  return <DispatchPage locale={await pageLocale(params)} />;
}
