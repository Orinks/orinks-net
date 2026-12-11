"use client";

import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient, useQuery } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Choice } from "@/lib/wickets-leaderboards/choice";
import { BoardPicker, type PickerGame } from "./board-picker";
import type { BoardText } from "./board-text";

type BoardsProps = { games: PickerGame[]; initial: Choice; text?: BoardText; action?: string };

/** The games a viewer sees: games not out yet only for Wicket's testers. */
export function visibleGames(games: PickerGame[], tester: boolean) {
  return tester ? games : games.filter((g) => !g.tester);
}

/** The board picker, with the games not out yet added for a signed-in
 * tester. Without a backend (the preview, tests) nobody is a tester. */
export function TesterBoards({ games, ...rest }: BoardsProps) {
  const [client] = useState(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    return url ? new ConvexReactClient(url) : null;
  });
  if (!client) return <BoardPicker games={visibleGames(games, false)} {...rest} />;
  return (
    <ConvexProviderWithClerk client={client} useAuth={useAuth}>
      <SignedInBoards games={games} {...rest} />
    </ConvexProviderWithClerk>
  );
}

function SignedInBoards({ games, ...rest }: BoardsProps) {
  const me = useQuery(api.games.getMyGamesPlayer);
  const tester = me?.testerGames?.includes("wickets") ?? false;
  return <BoardPicker games={visibleGames(games, tester)} {...rest} />;
}
