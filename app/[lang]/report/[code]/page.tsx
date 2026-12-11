import type { Metadata } from "next";
import { ReportPage } from "@/components/pages/ReportPage";
import { isTranslatedLocale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string; code: string }> };

export const dynamic = "force-dynamic";

// No language alternates: the page is never indexed, and its address holds
// a one-time code.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!isTranslatedLocale(lang)) return {};
  return {
    title: getTranslator(lang, "report")("meta.title"),
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  return <ReportPage code={(await params).code} locale={locale} />;
}
