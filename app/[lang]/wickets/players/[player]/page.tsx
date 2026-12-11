import type { Metadata } from "next";
import { WicketsPlayerPage, playerMetadata } from "@/components/pages/WicketsPlayerPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { pageLocale } from "@/lib/i18n/route";

// Read per request, as the English page explains.
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ lang: string; player: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang, player } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return playerMetadata(player, lang);
}

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  return <WicketsPlayerPage locale={locale} raw={(await params).player} />;
}
