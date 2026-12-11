import { DispatchDownloadsPage } from "@/components/pages/DispatchPage";
import { languageAlternates } from "@/lib/i18n/pages";

// Rebuilt at most every five minutes rather than on every visit. Dispatch's
// release workflow does not announce builds to the site, so this interval is
// what brings a new release onto the page.
export const revalidate = 300;

export const metadata = {
  title: "Freight Fate: Dispatch Downloads",
  description: "Download Freight Fate: Dispatch for Windows, macOS on Apple Silicon, or Linux.",
  alternates: languageAlternates("/freight-fate-dispatch/downloads"),
};

export default function Page() {
  return <DispatchDownloadsPage />;
}
