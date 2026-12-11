import type { Metadata } from "next";
import { HomePage } from "@/components/pages/HomePage";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  alternates: languageAlternates("/"),
};

export default async function Page({ params }: PageProps) {
  return <HomePage locale={await pageLocale(params)} />;
}
