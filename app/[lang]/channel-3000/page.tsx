import type { Metadata } from "next";
import { Channel3000Page } from "@/components/pages/Channel3000Pages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: "Channel 3000",
    description: getTranslator(lang, "channel-3000")("meta.description"),
    alternates: languageAlternates("/channel-3000"),
  };
}

export default async function Page({ params }: PageProps) {
  return <Channel3000Page locale={await pageLocale(params)} />;
}
