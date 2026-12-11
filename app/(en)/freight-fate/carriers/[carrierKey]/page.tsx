import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FreightFateCarrierPage } from "@/components/pages/FreightFateCarriers";
import { FREIGHT_FATE_CARRIERS, freightFateCarrier, freightFateCarrierHref } from "@/lib/freight-fate-carriers";
import { getTranslator } from "@/lib/i18n/messages";
import { isTranslatedPage, languageAlternates } from "@/lib/i18n/pages";

type CarrierPageProps = { params: Promise<{ carrierKey: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return FREIGHT_FATE_CARRIERS.map((carrier) => ({ carrierKey: carrier.key }));
}

export async function generateMetadata({ params }: CarrierPageProps): Promise<Metadata> {
  const carrier = freightFateCarrier((await params).carrierKey);
  if (!carrier) return { title: "Freight Fate Carrier Not Found" };
  const path = freightFateCarrierHref(carrier.key);
  return {
    title: getTranslator("en", "carriers")("meta.carrierTitle", { carrier: carrier.name }),
    description: carrier.description,
    ...(isTranslatedPage(path) ? { alternates: languageAlternates(path) } : {}),
  };
}

export default async function FreightFateCarrierRoute({ params }: CarrierPageProps) {
  const carrier = freightFateCarrier((await params).carrierKey);
  if (!carrier) notFound();
  return <FreightFateCarrierPage carrier={carrier} />;
}
