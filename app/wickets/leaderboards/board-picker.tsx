"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { hasRelaxed, type BoardPace, type Period, type WicketsBoard } from "@/lib/wickets-leaderboards";
import { periodEnd, periodKey } from "@/lib/wickets-leaderboards/periods";
import { ALL_GAMES, BOARDS, boardOf, boardTime, type Choice } from "@/lib/wickets-leaderboards/choice";
import { overview } from "@/lib/wickets-leaderboards/overview";
import { BoardTable } from "./board-table";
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
  /** By the board's address value ("daily", "yesterday" and so on). */
  boards: Record<string, Partial<Record<BoardPace, WicketsBoard>>>;
};

export const PACE_LABELS: Record<BoardPace, string> = {
  main: "Normal and Quick",
  relaxed: "Relaxed",
};

const PACES = Object.keys(PACE_LABELS) as BoardPace[];

const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";
const button = `inline-flex min-h-10 items-center justify-center rounded-md border border-line-strong px-4 py-2 font-semibold text-ink hover:bg-paper ${focusRing}`;
const pressedButton = `inline-flex min-h-10 items-center justify-center rounded-md border border-action bg-action px-4 py-2 font-semibold text-white ${focusRing}`;

/** "Safecracker, today" or "Sonar Dive, last week, Relaxed pace". */
export function boardTitle(game: PickerGame, choice: { period: Period; past: boolean }, pace: BoardPace) {
  const when = boardOf(choice).label.toLowerCase();
  return hasRelaxed(game, choice.period) && pace === "relaxed" ? `${game.name}, ${when}, Relaxed pace` : `${game.name}, ${when}`;
}

/** The game picker, the board buttons and the board they choose. It is a
 * GET form, so without scripts the buttons load the page for that board;
 * with them, the board changes in place and the address follows. */
type Read = { board?: WicketsBoard; failed?: boolean };

/** The service's name for a board, as lib/wickets-leaderboards names it. */
function kindOf(game: string, period: Period, pace: BoardPace) {
  return `${game}-${period}${pace === "relaxed" ? "-relaxed" : ""}`;
}

export function BoardPicker({ games, initial }: { games: PickerGame[]; initial: Choice }) {
  const [choice, setChoice] = useState(initial);
  const [read, setRead] = useState<Record<string, Read>>({});
  // A game not in the list (one not out yet, for a player who is not its
  // tester) shows the overview.
  const game = games.find((g) => g.id === choice.game);
  const paced = !!game && hasRelaxed(game, choice.period);
  const pace = paced ? choice.pace : "main";
  const board = boardOf(choice);
  // Which period's board: the open one, or the one before. The key names it
  // for the service, so a board read once is kept as the clock turns.
  const key = periodKey(choice.period, boardTime(choice, Date.now()));
  // The boards shown: one game's, or every game's main board for the overview.
  const shown = (game ? [game] : games).map((g) => {
    const kind = kindOf(g.id, choice.period, pace);
    const at = `${kind}/${key}`;
    return { game: g, at, board: g.boards[board.value]?.[pace] ?? read[at]?.board, failed: read[at]?.failed };
  });
  const missing = shown.filter((s) => !s.board && !s.failed).map((s) => s.at);
  const failed = shown.some((s) => s.failed);
  const missingKey = missing.join(" ");

  // A board the page did not bring is read from the service, once.
  useEffect(() => {
    if (!missingKey) return;
    let gone = false;
    const endsAt = periodEnd(choice.period, boardTime(choice, Date.now()));
    for (const at of missingKey.split(" ")) {
      // "safecracker-daily/2026-12-02": the open board is read without its
      // key, as the service names it then.
      const [kind, key] = at.split("/");
      fetch(`/api/games/wickets/${kind}/top${choice.past ? `/${key}` : ""}`)
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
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
  }, [missingKey, choice.period, choice.past]);

  const title = game ? boardTitle(game, choice, pace) : `All games, ${board.label.toLowerCase()}`;
  let body;
  if (failed) {
    body = <p>The scores could not be read. Try again later.</p>;
  } else if (missing.length > 0) {
    body = <p>Reading the scores…</p>;
  } else if (game) {
    body = <BoardTable board={shown[0].board!} ended={choice.past} labelledBy="leaderboard-title" />;
  } else {
    body = (
      <OverviewTable
        endsAt={shown[0].board!.endsAt}
        ended={choice.past}
        labelledBy="leaderboard-title"
        names={Object.fromEntries(games.map((g) => [g.id, g.name]))}
        overview={overview(shown.map((s) => ({ game: s.game.id, board: s.board! })))}
      />
    );
  }

  function choose(next: Choice) {
    setChoice(next);
    const value = boardOf(next).value;
    const params = new URLSearchParams(next.game === ALL_GAMES ? { board: value } : { game: next.game, board: value });
    const nextGame = games.find((g) => g.id === next.game);
    if (nextGame && hasRelaxed(nextGame, next.period) && next.pace === "relaxed") params.set("pace", "relaxed");
    window.history.replaceState(null, "", `?${params}`);
  }

  function press(event: MouseEvent<HTMLButtonElement>, next: Choice) {
    event.preventDefault();
    choose(next);
  }

  return (
    <form action="/wickets/leaderboards" method="get">
      <div className="flex flex-wrap items-end gap-6">
        <div>
          <label className="block font-semibold text-ink" htmlFor="leaderboard-game">
            Game
          </label>
          <select
            className={`mt-2 rounded-md border border-line-strong bg-white px-3 py-2 text-ink ${focusRing}`}
            id="leaderboard-game"
            name="game"
            onChange={(event) => choose({ ...choice, game: event.target.value })}
            value={game?.id ?? ALL_GAMES}
          >
            <option value={ALL_GAMES}>All games</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
        {/* Without scripts the pressed button's value comes after these, and
            the page reads the last value of each. */}
        <input name="board" type="hidden" value={board.value} />
        <div aria-label="Board" className="flex flex-wrap gap-3" role="group">
          {BOARDS.map((b) => (
            <button
              aria-pressed={board.value === b.value}
              className={board.value === b.value ? pressedButton : button}
              key={b.value}
              name="board"
              onClick={(event) => press(event, { ...choice, game: game?.id ?? ALL_GAMES, period: b.period, past: b.past })}
              type="submit"
              value={b.value}
            >
              {b.label}
            </button>
          ))}
        </div>
        {game && paced ? (
          <div aria-label="Pace" className="flex flex-wrap gap-3" role="group">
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
                {PACE_LABELS[p]}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <h2 className="mb-4 mt-8 text-2xl font-bold text-ink" id="leaderboard-title">
        {title}
      </h2>
      {body}
    </form>
  );
}
