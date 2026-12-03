import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import {
  PERIODS,
  hasRelaxed,
  onLiveSite,
  wicketsBoardSource,
  type BoardPace,
} from "@/lib/wickets-leaderboards";
import { liveBoards } from "@/lib/wickets-leaderboards/live";
import { ALL_GAMES, boardId, boardTime, choiceFrom } from "@/lib/wickets-leaderboards/choice";
import { openGames } from "@/lib/wickets-leaderboards/open";
import type { PickerGame } from "./board-picker";
import { TesterBoards } from "./tester-boards";

export const metadata: Metadata = {
  title: "Wicket's Leaderboards",
  description: "The daily, weekly and monthly challenge leaderboards for Wicket's.",
};

// Read per request: the boards follow the current UTC period, and the
// preview check is a Worker variable, not a build value.
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function WicketsLeaderboardsPage({ searchParams }: PageProps) {
  const now = Date.now();
  // A holiday special is listed only while its season's boards are open.
  const listed = openGames(now);
  const initial = choiceFrom((await searchParams) ?? {}, now, listed);
  const live = onLiveSite();
  // The live site reads the board shown (every game's main board for the
  // overview), and the page reads others as they are chosen; the preview
  // has no backend and shows every sample board.
  const source = live ? liveBoards() : wicketsBoardSource;

  if (!source) {
    return (
      <>
        <PageHeader title="Wicket's Leaderboards" />
        <Section>
          <p>The leaderboards are unavailable right now. Try again later.</p>
        </Section>
      </>
    );
  }

  const games: PickerGame[] = await Promise.all(
    listed.map(async (game) => {
      // The preview's sample boards: each period's open board and the one
      // before, and whichever the address asks for.
      const wanted = live
        ? [initial]
        : [...PERIODS.flatMap((period) => [0, 1].map((ago) => ({ period, ago }))), initial];
      const boards = Object.fromEntries(
        await Promise.all(
          wanted.map(async (b) => [
            boardId(b),
            Object.fromEntries(
              await Promise.all(
                (hasRelaxed(game, b.period) ? (["main", "relaxed"] as BoardPace[]) : (["main"] as BoardPace[]))
                  .filter(
                    (pace) =>
                      // A game not out yet is read in the browser, for its testers.
                      !live ||
                      (!game.tester &&
                        (initial.game === ALL_GAMES ? pace === "main" : game.id === initial.game && pace === initial.pace)),
                  )
                  .map(async (pace) => [pace, await source.board(game.id, b.period, pace, boardTime(b, now))]),
              ),
            ),
          ]),
        ),
      ) as PickerGame["boards"];
      return { id: game.id, name: game.name, pace: game.pace, relaxed: [...game.relaxed], tester: game.tester, boards };
    }),
  );

  return (
    <>
      <PageHeader title="Wicket's Leaderboards" intro={live ? undefined : "Sample scores."} />
      <Section>
        <TesterBoards games={games} initial={initial} />
        <p className="mt-8">
          <Link href="/wickets">About Wicket&apos;s and its games</Link>
        </p>
      </Section>
    </>
  );
}
