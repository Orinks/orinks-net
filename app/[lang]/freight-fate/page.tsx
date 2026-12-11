import type { Metadata } from "next";
import { FreightFateDriversBoard } from "@/components/FreightFateDriversBoard";
import { FreightFateIntro, FreightFatePitch } from "@/components/FreightFateLanding";
import { FreightFateUpdates } from "@/components/FreightFateUpdates";
import { paperLink } from "@/lib/freight-fate-paper-page";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";
import { getGame } from "@/lib/site";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "Freight Fate",
  alternates: languageAlternates("/freight-fate"),
};

// Same window as the English page; see the note there.
export const revalidate = 60;

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  const project = getGame("/freight-fate")!;
  const paper = await paperLink();
  return (
    <>
      <FreightFateIntro locale={locale} project={project} />
      <FreightFateDriversBoard locale={locale} />
      <FreightFateUpdates compact limit={5} locale={locale} />
      <FreightFatePitch locale={locale} paperLink={paper} project={project} />
    </>
  );
}
