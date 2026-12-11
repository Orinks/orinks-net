import { GamesPage } from "@/components/pages/GamesPage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Games",
  alternates: languageAlternates("/games"),
};

export default function Page() {
  return <GamesPage />;
}
