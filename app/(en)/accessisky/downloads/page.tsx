import { AccessiSkyDownloadsPage } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "AccessiSky Downloads",
  alternates: languageAlternates("/accessisky/downloads"),
};

export default function Page() {
  return <AccessiSkyDownloadsPage />;
}
