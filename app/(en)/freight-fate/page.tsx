import { FreightFateDriversBoard } from "@/components/FreightFateDriversBoard";
import { FreightFateUpdates } from "@/components/FreightFateUpdates";
import { FreightFateIntro, FreightFatePitch } from "@/components/FreightFateLanding";
import { paperLink } from "@/lib/freight-fate-paper-page";
import { languageAlternates } from "@/lib/i18n/pages";
import { getGame } from "@/lib/site";

export const metadata = {
  title: "Freight Fate",
  alternates: languageAlternates("/freight-fate"),
};

// This window governs the still frame the page is BUILT from -- what a
// crawler indexes, what a reader without JavaScript keeps, and what stays on
// screen until the browser has hydrated and taken over. Its stamp and every
// "updated N minutes ago" in it render from one moment, so they stay true to
// each other in a cached page.
//
// It is not what caps backend reads. Two things do that, and both survive
// this line being deleted: the cached snapshot behind
// getFreightFatePresenceBoardSnapshot, and the fact that the live
// subscription underneath takes no arguments, so every visitor watching the
// drivers list shares one cached execution rather than paying for their own.
// Do not reach for getFreightFateLivePresenceBoard to render anything here;
// that is the authoritative read, for deciding, not for showing.
export const revalidate = 60;

export default async function FreightFatePage() {
  const project = getGame("/freight-fate")!;
  const paper = await paperLink();
  return (
    <>
      <FreightFateIntro project={project} />
      <FreightFateDriversBoard />
      <FreightFateUpdates compact limit={5} />
      <FreightFatePitch paperLink={paper} project={project} />
    </>
  );
}
