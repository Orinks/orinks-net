import type { Metadata } from "next";
import { AccessiSkyPage } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "AccessiSky",
  alternates: languageAlternates("/accessisky"),
};

export default async function Page({ params }: PageProps) {
  return <AccessiSkyPage locale={await pageLocale(params)} />;
}
