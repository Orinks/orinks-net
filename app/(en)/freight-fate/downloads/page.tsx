import { FreightFateDownloadsPage } from "@/components/pages/FreightFateDownloadsPage";
import { languageAlternates } from "@/lib/i18n/pages";

// Rebuilt at most every five minutes rather than on every visit. A published
// release purges the release data it reads (app/api/notifications/send), so a
// new build still shows up straight away; the interval only bounds anything
// that skipped that notification.
export const revalidate = 300;

export const metadata = {
  title: "Freight Fate Downloads",
  alternates: languageAlternates("/freight-fate/downloads"),
};

export default function Page() {
  return <FreightFateDownloadsPage />;
}
