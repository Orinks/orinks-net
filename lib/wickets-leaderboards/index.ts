import { mockBoards } from "./mock";
import type { Period } from "./periods";

export { PERIODS, periodEnd, periodKey, type Period } from "./periods";

/** The games with ranked boards, by name. A game with `pace` has a Pace
 * setting: its Relaxed pace keeps a board of its own in each period listed
 * in `relaxed`, and Normal and Quick share the main one. A `tester` game is
 * not out yet: the page lists it only for its testers. */
const ALL_PERIODS = ["daily", "weekly", "monthly"] as const;
const NO_PERIODS = [] as const;
export const WICKETS_RANKED_GAMES = [
  { id: "basket-run", name: "Basket Run", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "belfry", name: "Belfry", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "birdsong-trail", name: "Birdsong Trail", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "clover-jig", name: "Clover Jig", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "cold-snap", name: "Cold Snap", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "cupids-quiver", name: "Cupid's Quiver", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "dead-mans-hand", name: "Dead Man's Hand", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "dragon-dance", name: "Dragon Dance", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "dustfall", name: "Dustfall", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "firefly-meadow", name: "Firefly Meadow", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "fireside-patience", name: "Fireside Patience", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "freewheel", name: "Freewheel", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "grandmas-grudge", name: "Grandma's Grudge", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "graveyard-shuffle", name: "Graveyard Shuffle", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "harvest-feast", name: "Harvest Feast", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "lamplighter", name: "Lamplighter", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "lantern-lake", name: "Lantern Lake", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "larkfield", name: "Larkfield", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "liberty-lights", name: "Liberty Lights", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "little-rapids", name: "Little Rapids", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "mantel-clocks", name: "Mantel Clocks", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "neon-rail", name: "Neon Rail: Black Sky Run", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "haunted-hallways", name: "Nevermore Manor", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "order-up", name: "Order Up!", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "pantry-mouse", name: "Pantry Mouse", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "pebbles", name: "Pebbles", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "midnight-lanes", name: "Pin Deck", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "riverboat-dice", name: "Riverboat Dice", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "rooftop-garden", name: "Rooftop Garden", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "safecracker", name: "Safecracker", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "signal-box", name: "Signal Box", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "sleigh-night", name: "Sleigh Night", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "slow-kettle", name: "Slow Kettle", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "more-snow", name: "Snow Duty", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "snowfall-skate", name: "Snowfall Skate", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "soft-landing", name: "Soft Landing", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "sonar-dive", name: "Sonar Dive", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "stargazer", name: "Stargazer", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "the-echo", name: "The Echo", pace: false, relaxed: NO_PERIODS, tester: false },
  { id: "tide-pools", name: "Tide Pools", pace: true, relaxed: ALL_PERIODS, tester: false },
  { id: "tightrope", name: "Tightrope", pace: true, relaxed: ALL_PERIODS, tester: false },
  // The game keeps no Relaxed board for the month.
  { id: "winter-wonderland", name: "Winter Wonderland", pace: true, relaxed: ["daily", "weekly"] as const, tester: false },
] as const;

/** Whether `game` keeps a Relaxed pace board for `period`. */
export function hasRelaxed(game: { relaxed: readonly string[] }, period: Period) {
  return game.relaxed.includes(period);
}

export type WicketsRankedGame = (typeof WICKETS_RANKED_GAMES)[number];
export type WicketsGameId = WicketsRankedGame["id"];

/** Which board of a period: the main one, or Relaxed pace's own. */
export type BoardPace = "main" | "relaxed";

/** The service's name for a board: "sonar-dive-weekly-relaxed". */
export function boardKind(game: string, period: Period, pace: BoardPace) {
  return `${game}-${period}${pace === "relaxed" ? "-relaxed" : ""}`;
}

export function wicketsRankedGame(id: string): WicketsRankedGame | undefined {
  return WICKETS_RANKED_GAMES.find((game) => game.id === id);
}

/** One period's board, shaped as the service's `top()` answers it, with the
 * period it belongs to. `of` counts every shown entry, not just `entries`. */
export type WicketsBoard = {
  key: string;
  endsAt: number;
  entries: { rank: number; name: string; score: number }[];
  of: number;
};

/** Where boards come from. The mock fills in until the service is live. */
export type WicketsBoardSource = {
  board(game: WicketsGameId, period: Period, pace: BoardPace, now: number): Promise<WicketsBoard>;
};

export const wicketsBoardSource: WicketsBoardSource = mockBoards;

/** Whether this deployment is the live site. Production is told apart the
 * way robots.txt does it: VERCEL_ENV, set per Worker in cloudflare.config.ts,
 * and a missing value counts as production. */
export function onLiveSite(env: Record<string, string | undefined> = process.env) {
  return env.VERCEL_ENV === undefined || env.VERCEL_ENV === "production";
}

const ENDS_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const SCORE = new Intl.NumberFormat("en-US");

/** "Sunday, November 15, 00:00 UTC". */
export function endsPhrase(ms: number) {
  const d = new Date(ms);
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${ENDS_DAY.format(d)}, ${time} UTC`;
}

/** "12,480". */
export function scorePhrase(score: number) {
  return SCORE.format(score);
}
