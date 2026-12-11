import type { Metadata } from "next";
import { WhatsNewPage } from "@/components/pages/WhatsNewPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";
import { getWhatsNewEntries, mergeWhatsNewEntries } from "@/lib/whats-new";
import { getStationNewsEntries } from "@/lib/whats-new-stations";

type PageProps = { params: Promise<{ lang: string }> };

// Same as the English page, which explains it. The entries and the RSS feed
// stay English.
export const dynamic = "force-dynamic";
const curatedEntries = getWhatsNewEntries();

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "site-pages");
  return {
    title: t("whatsNew.title"),
    description: t("whatsNew.description"),
    alternates: {
      ...languageAlternates("/whats-new"),
      types: { "application/rss+xml": "/whats-new/feed.xml" },
    },
  };
}

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  const entries = mergeWhatsNewEntries(curatedEntries, await getStationNewsEntries());
  return <WhatsNewPage entries={entries} locale={locale} />;
}
