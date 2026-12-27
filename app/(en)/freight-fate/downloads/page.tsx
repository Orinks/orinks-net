import { FreightFateDownloadsPage } from "@/components/pages/FreightFateDownloadsPage";
import { languageAlternates } from "@/lib/i18n/pages";

// Check GitHub on every visit, including releases without a site notification.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Freight Fate Downloads",
  alternates: languageAlternates("/freight-fate/downloads"),
};

export default function Page() {
  return <FreightFateDownloadsPage />;
}
