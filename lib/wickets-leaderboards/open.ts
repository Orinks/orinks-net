// Which games' boards are open, as the leaderboard service has it. Kept
// apart from index.ts, which the browser loads: this reads the service's
// own games.
import { GAMES } from "@/lib/wickets-online";
import { WICKETS_RANKED_GAMES, type WicketsRankedGame } from "./index";

type Season = { open(ms: number): boolean };

/** Whether `game`'s boards are open at `now`. A holiday special's are open
 * only in its season; outside it the page does not list the game. */
export function boardsOpen(game: string, now: number) {
  const season = (GAMES[game] as { season?: Season } | undefined)?.season;
  return !season || season.open(now);
}

/** The ranked games whose boards are open at `now`. */
export function openGames(now: number): WicketsRankedGame[] {
  return WICKETS_RANKED_GAMES.filter((game) => boardsOpen(game.id, now));
}
