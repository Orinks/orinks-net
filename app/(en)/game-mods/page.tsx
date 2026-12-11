import { GameModsPage } from "@/components/pages/SitePages";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Game Mods",
  alternates: languageAlternates("/game-mods"),
};

export default function Page() {
  return <GameModsPage />;
}
