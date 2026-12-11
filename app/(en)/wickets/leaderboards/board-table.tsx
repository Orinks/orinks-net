import type { WicketsBoard } from "@/lib/wickets-leaderboards";
import { boardT, type BoardTranslator } from "./board-text";

/** "Top 10 of 1,234 players.", "1 player." or "3 players." */
export function playersPhrase(bt: BoardTranslator, shown: number, of: number) {
  if (of > shown) return bt.plural("board.top", of, { shown: String(shown) });
  return bt.plural("board.players", of);
}

/** When the board closes, or closed. */
export function Ends({ at, ended, bt = boardT() }: { at: number; ended: boolean; bt?: BoardTranslator }) {
  return (
    <>
      {bt.rich(ended ? "board.ended" : "board.ends", { date: bt.ends(at) }, {
        time: (inner) => <time dateTime={new Date(at).toISOString()}>{inner}</time>,
      })}
    </>
  );
}

/** One board: who is on it and when it closes, then the table, named by
 * the heading `labelledBy`. An empty board says so in place of the table. */
export function BoardTable({
  board,
  ended,
  labelledBy,
  bt = boardT(),
}: {
  board: WicketsBoard;
  ended: boolean;
  labelledBy: string;
  bt?: BoardTranslator;
}) {
  if (board.entries.length === 0) {
    return (
      <p>
        {bt.t(ended ? "board.noScores" : "board.noScoresYet")} <Ends at={board.endsAt} bt={bt} ended={ended} />
      </p>
    );
  }

  return (
    <>
      <p>
        {playersPhrase(bt, board.entries.length, board.of)} <Ends at={board.endsAt} bt={bt} ended={ended} />
      </p>
      <table aria-labelledby={labelledBy} className="w-full max-w-2xl table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-line-strong">
            <th className="w-16 py-2 pr-4" scope="col">{bt.t("board.rank")}</th>
            <th className="py-2 pr-4" scope="col">{bt.t("board.player")}</th>
            <th className="w-28 py-2 text-right" scope="col">{bt.t("board.score")}</th>
          </tr>
        </thead>
        <tbody>
          {board.entries.map((entry) => (
            <tr className="border-b border-line" key={entry.rank}>
              <td className="py-2 pr-4">{entry.rank}</td>
              <th className="break-words py-2 pr-4 font-normal" scope="row">{entry.name}</th>
              <td className="py-2 text-right tabular-nums">{bt.score(entry.score)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
