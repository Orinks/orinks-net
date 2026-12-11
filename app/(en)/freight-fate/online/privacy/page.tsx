import { FreightFatePrivacyPage } from "@/components/pages/FreightFateOnlinePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Freight Fate Online Features",
  alternates: languageAlternates("/freight-fate/online/privacy"),
};

export default function Page() {
  return <FreightFatePrivacyPage />;
}
