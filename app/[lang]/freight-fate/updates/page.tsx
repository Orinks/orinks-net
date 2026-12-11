import type { Metadata } from "next";
import { UpdatesPage } from "@/components/FreightFateDriverPages";
import { parseUpdatesCursor } from "@/components/FreightFateUpdates";
import { languageAlternates } from "@/lib/i18n/pages";
import { getTranslator } from "@/lib/i18n/messages";
import { pageLocale } from "@/lib/i18n/route";

type Props = { params: Promise<{ lang: string }>; searchParams: Promise<{ before?: string }> };

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return {
    title: getTranslator(locale, "ff-drivers")("updates.metaTitle"),
    alternates: languageAlternates("/freight-fate/updates"),
  };
}

export default async function Page({ params, searchParams }: Props) {
  const locale = await pageLocale(params);
  return <UpdatesPage cursor={parseUpdatesCursor((await searchParams).before)} locale={locale} />;
}
