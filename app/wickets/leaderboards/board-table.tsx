import { endsPhrase, scorePhrase, type WicketsBoard } from "@/lib/wickets-leaderboards";

function playersPhrase(board: WicketsBoard) {
  if (board.of > board.entries.length) {
    return `Top ${board.entries.length} of ${scorePhrase(board.of)} players.`;
  }
  return board.of === 1 ? "1 player." : `${board.of} players.`;
}

/** When the board closes, or closed. */
export function Ends({ at, ended }: { at: number; ended: boolean }) {
  return (
    <>
      {ended ? "Ended" : "Ends"} <time dateTime={new Date(at).toISOString()}>{endsPhrase(at)}</time>.
    </>
  );
}

/** One board: who is on it and when it closes, then the table, named by
 * the heading `labelledBy`. An empty board says so in place of the table. */
export function BoardTable({ board, ended, labelledBy }: { board: WicketsBoard; ended: boolean; labelledBy: string }) {
  if (board.entries.length === 0) {
    return (
      <p>
        {ended ? "No scores." : "No scores yet."} <Ends at={board.endsAt} ended={ended} />
      </p>
    );
  }

  return (
    <>
      <p>
        {playersPhrase(board)} <Ends at={board.endsAt} ended={ended} />
      </p>
      <table aria-labelledby={labelledBy} className="w-full max-w-2xl table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-line-strong">
            <th className="w-16 py-2 pr-4" scope="col">Rank</th>
            <th className="py-2 pr-4" scope="col">Player</th>
            <th className="w-28 py-2 text-right" scope="col">Score</th>
          </tr>
        </thead>
        <tbody>
          {board.entries.map((entry) => (
            <tr className="border-b border-line" key={entry.rank}>
              <td className="py-2 pr-4">{entry.rank}</td>
              <th className="break-words py-2 pr-4 font-normal" scope="row">{entry.name}</th>
              <td className="py-2 text-right tabular-nums">{scorePhrase(entry.score)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
