import { notFound, redirect } from "next/navigation";
import { wicketsRankedGame } from "@/lib/wickets-leaderboards";
import { boardsOpen } from "@/lib/wickets-leaderboards/open";

type GamePageProps = { params: Promise<{ game: string }> };

export const dynamic = "force-dynamic";

/** The old page per game: its board is on the one page now. */
export default async function WicketsGameLeaderboardsPage({ params }: GamePageProps) {
  const game = wicketsRankedGame((await params).game);
  // A holiday special out of its season has no boards to show.
  if (!game || !boardsOpen(game.id, Date.now())) notFound();
  redirect(`/wickets/leaderboards?game=${game.id}`);
}
