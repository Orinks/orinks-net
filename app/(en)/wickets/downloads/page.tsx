import { WicketsDownloadsPage } from "@/components/pages/WicketsPage";
import { languageAlternates } from "@/lib/i18n/pages";
import wickets from "@/messages/en/wickets.json";

export const dynamic = "force-dynamic";

export const metadata = {
  title: wickets["downloads.title"],
  description: wickets["downloads.description"],
  alternates: languageAlternates("/wickets/downloads"),
};

export default function Page() {
  return <WicketsDownloadsPage />;
}
