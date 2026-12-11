import type { Metadata } from "next";
import { DeleteAccountPage } from "@/components/pages/AccountPages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "account")("delete.metaTitle"),
    alternates: languageAlternates("/account/delete"),
  };
}

export default async function Page({ params }: PageProps) {
  return <DeleteAccountPage locale={await pageLocale(params)} />;
}
