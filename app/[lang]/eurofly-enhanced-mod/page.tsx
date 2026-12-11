import type { Metadata } from "next";
import { EuroflyPage } from "@/components/pages/SitePages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "Eurofly Enhanced Mod",
  alternates: languageAlternates("/eurofly-enhanced-mod"),
};

export default async function Page({ params }: PageProps) {
  return <EuroflyPage locale={await pageLocale(params)} />;
}
