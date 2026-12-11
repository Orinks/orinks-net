import { WicketsPage } from "@/components/pages/WicketsPage";
import { languageAlternates } from "@/lib/i18n/pages";
import wickets from "@/messages/en/wickets.json";

export const metadata = {
  title: "Wicket's",
  description: wickets["meta.description"],
  alternates: languageAlternates("/wickets"),
};

export default function Page() {
  return <WicketsPage />;
}
