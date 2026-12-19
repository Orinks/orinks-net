// Server only: reads the leaderboard service's game list.
import { GAMES, kindsOf } from "@/lib/wickets-online";

/** Whether a game's boards are open at `ms`. A holiday special's boards
 * exist only in its season: outside it the service answers "not found", and
 * the game hides its row, so the page leaves the game out too. */
export function boardsOpen(id: string, ms: number) {
  const game = GAMES[id];
  return game !== undefined && kindsOf(id, game, ms).length > 0;
}
