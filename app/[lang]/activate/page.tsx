import type { Metadata } from "next";
import { ActivatePage } from "@/components/pages/ActivatePage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }>; searchParams: Promise<{ code?: string }> };

export async function generateMetadata({ params }: Pick<PageProps, "params">): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "online")("meta.activateTitle"),
    alternates: languageAlternates("/activate"),
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const locale = await pageLocale(params);
  const { code } = await searchParams;
  return <ActivatePage code={code ?? ""} locale={locale} />;
}
