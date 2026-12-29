import { ConnectGamePage } from "@/components/pages/ConnectGamePage";
import { languageAlternates } from "@/lib/i18n/pages";

export const metadata = {
  title: "Connect a game",
  alternates: languageAlternates("/games/connect"),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; game?: string }> }) {
  const { code, game } = await searchParams;
  return <ConnectGamePage code={code ?? ""} game={game} />;
}
