import { FreightFateSetupPage } from "@/components/pages/FreightFateOnlinePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Freight Fate Online Setup",
  alternates: languageAlternates("/freight-fate/online/setup"),
};

export default function Page() {
  return <FreightFateSetupPage />;
}
