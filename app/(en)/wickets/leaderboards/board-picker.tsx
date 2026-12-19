"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { hasRelaxed, type BoardPace, type Period, type WicketsBoard } from "@/lib/wickets-leaderboards";
import { periodEnd, periodKey } from "@/lib/wickets-leaderboards/periods";
import { ALL_GAMES, boardId, boardTime, oldest, type Choice } from "@/lib/wickets-leaderboards/choice";
import { overview, TOP } from "@/lib/wickets-leaderboards/overview";
import { BoardTable, playersPhrase } from "./board-table";
import { useBoardT, type BoardKey, type BoardTranslator } from "./board-text";
import { OverviewTable } from "./overview-table";

/** A game and the boards the page has already read: every one on the
 * preview's sample boards, only the one shown on the live site. */
export type PickerGame = {
  id: string;
  name: string;
  pace: boolean;
  /** The periods with a Relaxed pace board. */
  relaxed: Period[];
  /** Not out yet: listed only for its testers. */
  tester: boolean;
  /** By boardId: "daily:0" for today's, "daily:1" for yesterday's. */
  boards: Record<string, Partial<Record<BoardPace, WicketsBoard>>>;
};

const PERIODS: Period[] = ["daily", "weekly", "monthly"];

const PACES: BoardPace[] = ["main", "relaxed"];

const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";
const button = `inline-flex min-h-10 items-center justify-center rounded-md border border-line-strong px-4 py-2 font-semibold text-ink hover:bg-paper ${focusRing}`;
const pressedButton = `inline-flex min-h-10 items-center justify-center rounded-md border border-action bg-action px-4 py-2 font-semibold text-white ${focusRing}`;

/** "Safecracker, today" or "Sonar Dive, December 1, Relaxed pace". */
export function boardTitle(
  game: PickerGame,
  choice: { period: Period; ago: number },
  pace: BoardPace,
  now: number,
  bt: BoardTranslator,
) {
  const values = { game: game.name, when: bt.when(choice, now) };
  return bt.rich(hasRelaxed(game, choice.period) && pace === "relaxed" ? "board.titleRelaxed" : "board.title", values);
}

/** The game picker, the board buttons and the board they choose. It is a
 * GET form, so without scripts the buttons load the page for that board;
 * with them, the board changes in place and the address follows. */
type Read = { board?: WicketsBoard; failed?: boolean };

/** The service's name for a board, as lib/wickets-leaderboards names it. */
function kindOf(game: string, period: Period, pace: BoardPace) {
  return `${game}-${period}${pace === "relaxed" ? "-relaxed" : ""}`;
}

export function BoardPicker({
  games,
  initial,
  action = "/wickets/leaderboards",
}: {
  games: PickerGame[];
  initial: Choice;
  /** The page's own address, for the buttons without scripts. */
  action?: string;
}) {
  const bt = useBoardT();
  const [choice, setChoice] = useState(initial);
  const [read, setRead] = useState<Record<string, Read>>({});
  // Set by the first change of board, so the status line stays quiet on load.
  const [switched, setSwitched] = useState(false);
  // A game not in the list (one not out yet, for a player who is not its
  // tester) shows the overview.
  const game = games.find((g) => g.id === choice.game);
  const paced = !!game && hasRelaxed(game, choice.period);
  const pace = paced ? choice.pace : "main";
  const now = Date.now();
  // Which period's board: the open one, or one before. The key names it for
  // the service, so a board read once is kept as the clock turns.
  const key = periodKey(choice.period, boardTime(choice, now));
  const ended = choice.ago > 0;
  const furthest = oldest(choice.period, now);
  // The boards shown: one game's, or every game's main board for the overview.
  const shown = (game ? [game] : games).map((g) => {
    const kind = kindOf(g.id, choice.period, pace);
    const at = `${kind}/${key}`;
    return { game: g, at, board: g.boards[boardId(choice)]?.[pace] ?? read[at]?.board, failed: read[at]?.failed };
  });
  const missing = shown.filter((s) => !s.board && !s.failed).map((s) => s.at);
  const failed = shown.some((s) => s.failed);
  const missingKey = missing.join(" ");

  // A board the page did not bring is read from the service, once.
  useEffect(() => {
    if (!missingKey) return;
    let gone = false;
    const endsAt = periodEnd(choice.period, boardTime(choice, Date.now()));
    const past = choice.ago > 0;
    for (const at of missingKey.split(" ")) {
      // "safecracker-daily/2026-12-02": the open board is read without its
      // key, as the service names it then.
      const [kind, key] = at.split("/");
      fetch(`/api/games/wickets/${kind}/top${past ? `/${key}` : ""}`)
        .then((response) =>
          // "Not found": a board that is closed now, such as a holiday
          // special's once its season ends. It has no scores, so one closed
          // board never hides the rest.
          response.status === 404
            ? { key, entries: [], of: 0 }
            : response.ok
              ? response.json()
              : Promise.reject(new Error(String(response.status))),
        )
        .then((answer: { key: string; entries: WicketsBoard["entries"]; of: number }) => {
          if (gone) return;
          setRead((r) => ({ ...r, [at]: { board: { key: answer.key, endsAt, entries: answer.entries, of: answer.of } } }));
        })
        .catch(() => {
          if (!gone) setRead((r) => ({ ...r, [at]: { failed: true } }));
        });
    }
    return () => {
      gone = true;
    };
  }, [missingKey, choice.period, choice.ago]);

  const title = game ? boardTitle(game, choice, pace, now, bt) : bt.t("board.titleAll", { when: bt.when(choice, now) });
  let body;
  if (failed) {
    body = <p>{bt.t("board.failed")}</p>;
  } else if (missing.length > 0) {
    body = <p>{bt.t("board.reading")}</p>;
  } else if (game) {
    body = <BoardTable board={shown[0].board!} bt={bt} ended={ended} labelledBy="leaderboard-title" />;
  } else {
    body = (
      <OverviewTable
        bt={bt}
        endsAt={shown[0].board!.endsAt}
        ended={ended}
        labelledBy="leaderboard-title"
        names={Object.fromEntries(games.map((g) => [g.id, g.name]))}
        overview={overview(shown.map((s) => ({ game: s.game.id, board: s.board! })))}
      />
    );
  }

  // What the status line says once a changed board is in: its title, then who
  // is on it, or that it could not be read. Two lines, not one built sentence.
  let status = null;
  if (switched && failed) {
    status = <p>{bt.t("board.failed")}</p>;
  } else if (switched && missing.length === 0) {
    // The same count the board's own line gives (BoardTable, OverviewTable).
    const all = game ? null : overview(shown.map((s) => ({ game: s.game.id, board: s.board! }))).entries.length;
    const listed = all === null ? shown[0].board!.entries.length : Math.min(all, TOP);
    const of = all === null ? shown[0].board!.of : all;
    status = (
      <>
        <p>{title}</p>
        <p>{listed === 0 ? bt.t(ended ? "board.noScores" : "board.noScoresYet") : playersPhrase(bt, listed, of)}</p>
      </>
    );
  }

  function choose(next: Choice) {
    setChoice(next);
    setSwitched(true);
    const params = new URLSearchParams(
      next.game === ALL_GAMES ? { board: next.period } : { game: next.game, board: next.period },
    );
    if (next.ago > 0) params.set("ago", String(next.ago));
    const nextGame = games.find((g) => g.id === next.game);
    if (nextGame && hasRelaxed(nextGame, next.period) && next.pace === "relaxed") params.set("pace", "relaxed");
    window.history.replaceState(null, "", `?${params}`);
  }

  function press(event: MouseEvent<HTMLButtonElement>, next: Choice) {
    event.preventDefault();
    choose(next);
  }

  return (
    <form action={action} method="get">
      <div className="flex flex-wrap items-end gap-6">
        <div>
          <label className="block font-semibold text-ink" htmlFor="leaderboard-game">
            {bt.t("board.game")}
          </label>
          <select
            className={`mt-2 rounded-md border border-line-strong bg-white px-3 py-2 text-ink ${focusRing}`}
            id="leaderboard-game"
            name="game"
            onChange={(event) => choose({ ...choice, game: event.target.value })}
            value={game?.id ?? ALL_GAMES}
          >
            <option value={ALL_GAMES}>{bt.t("board.allGames")}</option>
            {games.map((g) => (
              <option key={g.id} lang={bt.english ? undefined : "en"} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        {/* Without scripts the pressed button's value comes after these, and
            the page reads the last value of each. */}
        <input name="board" type="hidden" value={choice.period} />
        <input name="ago" type="hidden" value={choice.ago} />
        <div aria-label={bt.t("board.group")} className="flex flex-wrap gap-3" role="group">
          {PERIODS.map((period) => (
            <button
              aria-pressed={choice.period === period && choice.ago === 0}
              className={choice.period === period && choice.ago === 0 ? pressedButton : button}
              key={period}
              name="board"
              onClick={(event) => press(event, { ...choice, game: game?.id ?? ALL_GAMES, period, ago: 0 })}
              type="submit"
              value={period}
            >
              {bt.t(`board.period.${period}` as BoardKey)}
            </button>
          ))}
        </div>
        <div aria-label={bt.t("board.earlier")} className="flex flex-wrap gap-3" role="group">
          <Step
            disabled={choice.ago >= furthest}
            label={bt.t(`board.previous.${choice.period}` as BoardKey)}
            onPress={(event) => press(event, { ...choice, game: game?.id ?? ALL_GAMES, ago: choice.ago + 1 })}
            value={choice.ago + 1}
          />
          <Step
            disabled={choice.ago === 0}
            label={bt.t(`board.next.${choice.period}` as BoardKey)}
            onPress={(event) => press(event, { ...choice, game: game?.id ?? ALL_GAMES, ago: choice.ago - 1 })}
            value={choice.ago - 1}
          />
        </div>
        {game && paced ? (
          <div aria-label={bt.t("board.pace")} className="flex flex-wrap gap-3" role="group">
            <input name="pace" type="hidden" value={pace} />
            {PACES.map((p) => (
              <button
                aria-pressed={pace === p}
                className={pace === p ? pressedButton : button}
                key={p}
                name="pace"
                onClick={(event) => press(event, { ...choice, game: game.id, pace: p })}
                type="submit"
                value={p}
              >
                {bt.t(`board.pace.${p}` as BoardKey)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div aria-live="polite" className="sr-only" role="status">
        {status}
      </div>
      <h2 className="mb-4 mt-8 text-2xl font-bold text-ink" id="leaderboard-title">
        {title}
      </h2>
      {body}
    </form>
  );
}

/** Previous or Next. Out of boards that way it stays in place, marked
 * unavailable, so the pair does not move under the reader. */
function Step({
  label,
  value,
  disabled,
  onPress,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      aria-disabled={disabled || undefined}
      className={`${button} aria-disabled:cursor-not-allowed aria-disabled:opacity-60`}
      name="ago"
      onClick={(event) => (disabled ? event.preventDefault() : onPress(event))}
      type="submit"
      value={disabled ? Math.max(value - 1, 0) : value}
    >
      {label}
    </button>
  );
}
