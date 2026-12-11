import type { Metadata } from "next";
import { SaltwakePage } from "@/components/pages/SaltwakePage";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "Saltwake",
  alternates: languageAlternates("/saltwake"),
};

export default async function Page({ params }: PageProps) {
  return <SaltwakePage locale={await pageLocale(params)} />;
}
