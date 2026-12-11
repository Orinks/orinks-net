import type { Metadata } from "next";
import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "AccessiWeather",
  alternates: languageAlternates("/accessiweather"),
};

export default async function Page({ params }: PageProps) {
  return <AppLanding href="/accessiweather" locale={await pageLocale(params)} />;
}
