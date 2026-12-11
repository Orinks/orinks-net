import type { Metadata } from "next";
import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "AccessiClock",
  alternates: languageAlternates("/accessiclock"),
};

export default async function Page({ params }: PageProps) {
  return <AppLanding href="/accessiclock" locale={await pageLocale(params)} />;
}
