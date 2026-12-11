import { FreightFateRulesPage } from "@/components/pages/FreightFateOnlinePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Freight Fate Online Rules",
  alternates: languageAlternates("/freight-fate/online/rules"),
};

export default function Page() {
  return <FreightFateRulesPage />;
}
