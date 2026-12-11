import { SpectraDownloadsPage } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

// Rebuilt at most every five minutes rather than on every visit. A published
// release purges the release data it reads (app/api/notifications/send), so a
// new build still shows up straight away; the interval only bounds anything
// that skipped that notification.
export const revalidate = 300;

export const metadata = {
  title: "Spectra Downloads",
  alternates: languageAlternates("/spectra/downloads"),
};

export default function Page() {
  return <SpectraDownloadsPage />;
}
