import type { Metadata } from "next";
import { FreightFateIntro, FreightFateLiveLinks, FreightFatePitch } from "@/components/FreightFateLanding";
import { paperLink } from "@/lib/freight-fate-paper-page";
import { languageAlternates } from "@/lib/i18n/pages";
import { pageLocale } from "@/lib/i18n/route";
import { getGame } from "@/lib/site";

type PageProps = { params: Promise<{ lang: string }> };

export const metadata: Metadata = {
  title: "Freight Fate",
  alternates: languageAlternates("/freight-fate"),
};

// Same window as the English page. The live drivers board and the updates
// list are English-only for now; this page links to them instead.
export const revalidate = 60;

export default async function Page({ params }: PageProps) {
  const locale = await pageLocale(params);
  const project = getGame("/freight-fate")!;
  const paper = await paperLink();
  return (
    <>
      <FreightFateIntro locale={locale} project={project} />
      <FreightFateLiveLinks locale={locale} />
      <FreightFatePitch locale={locale} paperLink={paper} project={project} />
    </>
  );
}
