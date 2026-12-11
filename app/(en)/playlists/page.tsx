import { PlaylistsPage } from "@/components/pages/PlaylistsPage";
import { languageAlternates } from "@/lib/i18n/pages";

export const revalidate = 1800;

export const metadata = {
  title: "Playlists",
  alternates: languageAlternates("/playlists"),
};

export default function Page() {
  return <PlaylistsPage />;
}
