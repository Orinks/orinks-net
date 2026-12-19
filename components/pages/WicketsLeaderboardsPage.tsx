import Link from "next/link";
import { PageText } from "@/components/i18n/PageText";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import {
  PERIODS,
  WICKETS_RANKED_GAMES,
  hasRelaxed,
  onLiveSite,
  wicketsBoardSource,
  type BoardPace,
} from "@/lib/wickets-leaderboards";
import { liveBoards } from "@/lib/wickets-leaderboards/live";
import { boardsOpen } from "@/lib/wickets-leaderboards/seasons";
import { ALL_GAMES, boardId, boardTime, choiceFrom } from "@/lib/wickets-leaderboards/choice";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";
import type { PickerGame } from "@/app/(en)/wickets/leaderboards/board-picker";
import { TesterBoards } from "@/app/(en)/wickets/leaderboards/tester-boards";

export type Search = Record<string, string | string[] | undefined>;

/** Wicket's leaderboards, in any language. */
export async function WicketsLeaderboardsPage({ search, locale = "en" }: { search: Search; locale?: Locale }) {
  const t = getTranslator(locale, "wickets");
  const now = Date.now();
  const initial = choiceFrom(search ?? {}, now);
  const live = onLiveSite();
  // The live site reads the board shown (every game's main board for the
  // overview), and the page reads others as they are chosen; the preview
  // has no backend and shows every sample board.
  const source = live ? liveBoards() : wicketsBoardSource;

  if (!source) {
    return (
      <>
        <PageHeader title={t("boards.title")} />
        <Section>
          <p>{t("boards.unavailable")}</p>
        </Section>
      </>
    );
  }

  // A holiday special out of season has no boards on the live site.
  const ranked = live ? WICKETS_RANKED_GAMES.filter((game) => boardsOpen(game.id, now)) : WICKETS_RANKED_GAMES;
  const games: PickerGame[] = await Promise.all(
    ranked.map(async (game) => {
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

  const about = linkTo(locale, "/wickets", t("about"));
  return (
    <>
      <PageHeader title={t("boards.title")} intro={live ? undefined : t("boards.sample")} />
      <Section>
        <PageText locale={locale} namespaces={["wickets"]}>
          <TesterBoards action={localeHref(locale, "/wickets/leaderboards").href} games={games} initial={initial} />
        </PageText>
        <p className="mt-8">
          <Link href={about.href}>{about.label}</Link>
        </p>
      </Section>
    </>
  );
}
