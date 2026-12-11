import type { Metadata } from "next";
import { AccessiWeatherDownloadsPage } from "@/components/pages/AppPages";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

// Rebuilt at most every five minutes rather than on every visit. A published
// release purges the release data it reads (app/api/notifications/send), so a
// new build still shows up straight away; the interval only bounds anything
// that skipped that notification.
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  const t = getTranslator(lang, "projects");
  return {
    title: t("downloadsPage.title", { project: "AccessiWeather" }),
    alternates: languageAlternates("/accessiweather/downloads"),
  };
}

export default async function Page({ params }: PageProps) {
  return <AccessiWeatherDownloadsPage locale={await pageLocale(params)} />;
}
