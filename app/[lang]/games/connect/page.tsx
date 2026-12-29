import type { Metadata } from "next";
import { ConnectGamePage } from "@/components/pages/ConnectGamePage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ code?: string; game?: string }> };

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "connect")("meta.title"),
    alternates: languageAlternates("/games/connect"),
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const locale = await pageLocale(params);
  const { code, game } = await searchParams;
  return <ConnectGamePage code={code ?? ""} game={game} locale={locale} />;
}
