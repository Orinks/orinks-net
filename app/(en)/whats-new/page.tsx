import { WhatsNewPage } from "@/components/pages/WhatsNewPage";
import { languageAlternates } from "@/lib/i18n/pages";
import { getWhatsNewEntries, mergeWhatsNewEntries } from "@/lib/whats-new";
import { getStationNewsEntries } from "@/lib/whats-new-stations";
import pageText from "@/messages/en/site-pages.json";

// Each accepted batch of radio stations is recorded as an announcement when
// it is accepted, and the page reads those per request so the entry is there
// on the next load. The curated entries are validated when the module loads,
// which `next build` does, so they stay a build gate.
export const dynamic = "force-dynamic";
const curatedEntries = getWhatsNewEntries();

export const metadata = {
  title: pageText["whatsNew.title"],
  description: pageText["whatsNew.description"],
  alternates: {
    ...languageAlternates("/whats-new"),
    types: { "application/rss+xml": "/whats-new/feed.xml" },
  },
};

export default async function Page() {
  const entries = mergeWhatsNewEntries(curatedEntries, await getStationNewsEntries());
  return <WhatsNewPage entries={entries} />;
}
