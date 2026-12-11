import { AccessiSkyPage } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "AccessiSky",
  alternates: languageAlternates("/accessisky"),
};

export default function Page() {
  return <AccessiSkyPage />;
}
