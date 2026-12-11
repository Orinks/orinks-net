import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreightFateCarrierPage } from "@/components/pages/FreightFateCarriers";
import { FREIGHT_FATE_CARRIERS, freightFateCarrier, freightFateCarrierHref } from "@/lib/freight-fate-carriers";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { isTranslatedPage, languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string; carrierKey: string }> };

export function generateStaticParams() {
  return FREIGHT_FATE_CARRIERS.map((carrier) => ({ carrierKey: carrier.key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang, carrierKey } = await params;
  const carrier = freightFateCarrier(carrierKey);
  if (!isTranslatedLocale(lang) || !carrier) return {};
  const path = freightFateCarrierHref(carrier.key);
  return {
    title: getTranslator(lang, "carriers")("meta.carrierTitle", { carrier: carrier.name }),
    description: getTranslator(lang, "carrier-words")(`carrier.${carrier.key}.description` as never),
    ...(isTranslatedPage(path) ? { alternates: languageAlternates(path) } : {}),
  };
}

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  const carrier = freightFateCarrier((await params).carrierKey);
  if (!carrier) notFound();
  return <FreightFateCarrierPage carrier={carrier} locale={locale} />;
}
