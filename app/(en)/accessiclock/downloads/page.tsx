import { AccessiClockDownloadsPage } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "AccessiClock Downloads",
  alternates: languageAlternates("/accessiclock/downloads"),
};

export default function Page() {
  return <AccessiClockDownloadsPage />;
}
