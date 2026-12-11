import { Fragment } from "react";
import { Ends, playersPhrase } from "./board-table";
import { boardT, type BoardTranslator } from "./board-text";
import {
  FIRST_PLACE_POINTS,
  TOP,
  type Overview,
} from "@/lib/wickets-leaderboards/overview";

/** Every game's board for one period, as one table of players by points,
 * named by the heading `labelledBy`. `names` gives each game's name by id. */
export function OverviewTable({
  overview,
  endsAt,
  ended,
  names,
  labelledBy,
  bt = boardT(),
}: {
  overview: Overview;
  endsAt: number;
  ended: boolean;
  names: Record<string, string>;
  labelledBy: string;
  bt?: BoardTranslator;
}) {
  const ends = <Ends at={endsAt} bt={bt} ended={ended} />;
  if (overview.entries.length === 0) {
    return (
      <p>
        {bt.t(ended ? "board.noScores" : "board.noScoresYet")} {ends}
      </p>
    );
  }
  const of = overview.entries.length;
  const shown = overview.entries.slice(0, TOP);
  return (
    <>
      <p>
        {playersPhrase(bt, shown.length, of)} {ends}
      </p>
      <p>{bt.t("board.points", { points: String(FIRST_PLACE_POINTS) })}</p>
      <table
        aria-labelledby={labelledBy}
        className="w-full max-w-3xl table-fixed border-collapse text-left"
      >
        <thead>
          <tr className="border-b border-line-strong">
            <th className="w-16 py-2 pr-4" scope="col">
              {bt.t("board.rank")}
            </th>
            <th className="py-2 pr-4" scope="col">
              {bt.t("board.player")}
            </th>
            <th className="w-20 py-2 pr-4 text-right" scope="col">
              {bt.t("board.pointsColumn")}
            </th>
            <th className="py-2" scope="col">
              {bt.t("board.places")}
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((entry) => (
            <tr className="border-b border-line" key={entry.name}>
              <td className="py-2 pr-4">{entry.rank}</td>
              <th className="break-words py-2 pr-4 font-normal" scope="row">
                {entry.name}
              </th>
              <td className="py-2 pr-4 text-right tabular-nums">
                {entry.points}
              </td>
              <td className="break-words py-2">
                {entry.placings.map((p, i) => (
                  <Fragment key={p.game}>
                    {i > 0 ? bt.t("board.separator") : null}
                    {bt.rich("board.placing", { place: bt.place(p.rank), game: names[p.game] ?? p.game })}
                  </Fragment>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
