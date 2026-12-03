import { PERIODS, WICKETS_RANKED_GAMES, hasRelaxed, type BoardPace, type Period, type WicketsRankedGame } from "./index";
import { periodStart } from "./periods";

/** The game picker's value for every game at once, the overview. */
export const ALL_GAMES = "all";

/** The first boards: nothing was ranked before this month. */
export const FIRST_BOARD = Date.UTC(2026, 10, 1);

/** The board a page shows: a game (or ALL_GAMES), a period, how many
 * periods before the open one (0 for the open board), and, for a game with
 * a Pace setting, which pace's board. */
export type Choice = { game: string; period: Period; ago: number; pace: BoardPace };

/** A moment inside the board's period: now, or the last moment of the
 * period `ago` periods back. */
export function boardTime(choice: { period: Period; ago: number }, now: number) {
  let at = now;
  for (let i = 0; i < choice.ago; i++) at = periodStart(choice.period, at) - 1;
  return at;
}

/** How far back a period's boards go. */
export function oldest(period: Period, now: number) {
  let ago = 0;
  for (let at = now; periodStart(period, at) > FIRST_BOARD; at = periodStart(period, at) - 1) ago++;
  return ago;
}

/** Where a page keeps a board it has read: "daily:0", "weekly:3". */
export function boardId(choice: { period: Period; ago: number }) {
  return `${choice.period}:${choice.ago}`;
}

type Search = Record<string, string | string[] | undefined>;

/** A parameter's values, in order. */
function all(value: string | string[] | undefined) {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

/** A parameter's last value: a form sends the current choice first and the
 * pressed button's after it. */
function last(value: string | string[] | undefined) {
  return all(value).at(-1);
}

// Addresses from before the Previous and Next buttons.
const OLD_BOARDS: Record<string, [Period, number]> = {
  yesterday: ["daily", 1],
  "last-week": ["weekly", 1],
  "last-month": ["monthly", 1],
};

/** The board the address asks for, or today's overview of every game. A
 * pressed board button opens that period's open board; a pressed Previous
 * or Next button moves within the period. `games` are the games the page
 * lists: an address naming any other game gets the overview. */
export function choiceFrom(
  search: Search,
  now = Date.now(),
  games: readonly WicketsRankedGame[] = WICKETS_RANKED_GAMES,
): Choice {
  const game = games.find((g) => g.id === last(search.game));
  const asked = last(search.board) ?? "";
  const [period, oldAgo] = (PERIODS as readonly string[]).includes(asked)
    ? [asked as Period, 0]
    : (OLD_BOARDS[asked] ?? ["daily", 0]);
  const pressedBoard = all(search.board).length > 1 && all(search.ago).length <= 1;
  const wanted = pressedBoard ? 0 : Number.parseInt(last(search.ago) ?? String(oldAgo), 10);
  const ago = Number.isFinite(wanted) ? Math.min(Math.max(wanted, 0), oldest(period, now)) : 0;
  const pace: BoardPace = game && hasRelaxed(game, period) && last(search.pace) === "relaxed" ? "relaxed" : "main";
  return { game: game?.id ?? ALL_GAMES, period, ago, pace };
}

const DAY_NAME = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const MONTH_NAME = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const OPEN: Record<Period, string> = { daily: "today", weekly: "this week", monthly: "this month" };
const BEFORE: Record<Period, string> = { daily: "yesterday", weekly: "last week", monthly: "last month" };

/** "today", "yesterday", "December 1", "week of November 23", "October 2026". */
export function whenPhrase(choice: { period: Period; ago: number }, now: number) {
  if (choice.ago === 0) return OPEN[choice.period];
  if (choice.ago === 1) return BEFORE[choice.period];
  const start = periodStart(choice.period, boardTime(choice, now));
  switch (choice.period) {
    case "daily":
      return DAY_NAME.format(start);
    case "weekly":
      return `week of ${DAY_NAME.format(start)}`;
    case "monthly":
      return MONTH_NAME.format(start);
  }
}

/** The Previous and Next buttons' words for a period. */
export const STEP: Record<Period, string> = { daily: "day", weekly: "week", monthly: "month" };
