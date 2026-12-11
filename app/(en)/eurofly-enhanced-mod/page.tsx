import { EuroflyPage } from "@/components/pages/SitePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Eurofly Enhanced Mod",
  alternates: languageAlternates("/eurofly-enhanced-mod"),
};

export default function Page() {
  return <EuroflyPage />;
}
