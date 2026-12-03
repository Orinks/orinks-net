import { WICKETS_RANKED_GAMES, hasRelaxed, type BoardPace, type Period } from "./index";
import { periodStart } from "./periods";

/** The game picker's value for every game at once, the overview. */
export const ALL_GAMES = "all";

/** The boards of a game, by the address's `board` value: each period's
 * open board, and the one before it. */
export const BOARDS = [
  { value: "daily", period: "daily", past: false, label: "Today" },
  { value: "yesterday", period: "daily", past: true, label: "Yesterday" },
  { value: "weekly", period: "weekly", past: false, label: "This week" },
  { value: "last-week", period: "weekly", past: true, label: "Last week" },
  { value: "monthly", period: "monthly", past: false, label: "This month" },
  { value: "last-month", period: "monthly", past: true, label: "Last month" },
] as const;

export type Board = (typeof BOARDS)[number];

/** The board a page shows: a game (or ALL_GAMES), a period, whether it is
 * the period before the open one, and, for a game with a Pace setting,
 * which pace's board. */
export type Choice = { game: string; period: Period; past: boolean; pace: BoardPace };

/** The `board` value of a choice. */
export function boardOf(choice: { period: Period; past: boolean }): Board {
  return BOARDS.find((b) => b.period === choice.period && b.past === choice.past)!;
}

/** A moment inside the board's period: now, or the end of the period before. */
export function boardTime(choice: { period: Period; past: boolean }, now: number) {
  return choice.past ? periodStart(choice.period, now) - 1 : now;
}

type Search = Record<string, string | string[] | undefined>;

/** A parameter's last value: a form sends the current choice first and the
 * pressed button's after it. */
function last(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[value.length - 1] : value;
}

/** The board the address asks for, or today's overview of every game. */
export function choiceFrom(search: Search): Choice {
  const game = WICKETS_RANKED_GAMES.find((g) => g.id === last(search.game));
  const board = BOARDS.find((b) => b.value === last(search.board)) ?? BOARDS[0];
  const period: Period = board.period;
  const pace: BoardPace = game && hasRelaxed(game, period) && last(search.pace) === "relaxed" ? "relaxed" : "main";
  return { game: game?.id ?? ALL_GAMES, period, past: board.past, pace };
}

