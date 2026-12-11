import { AppLanding } from "@/components/pages/AppPages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Station Scout",
  alternates: languageAlternates("/station-scout"),
};

export default function Page() {
  return <AppLanding href="/station-scout" />;
}
