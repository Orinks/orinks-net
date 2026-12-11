import type { Metadata } from "next";
import { ContactPage } from "@/components/pages/ContactPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "contact")("meta.title"),
    alternates: languageAlternates("/contact"),
  };
}

export default async function Page({ params }: PageProps) {
  return <ContactPage locale={await pageLocale(params)} />;
}
