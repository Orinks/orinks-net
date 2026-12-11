import { notFound, redirect } from "next/navigation";
import { pageLocale } from "@/lib/i18n/route";
import { wicketsRankedGame } from "@/lib/wickets-leaderboards";

type GamePageProps = { params: Promise<{ lang: string; game: string }> };

export const dynamic = "force-dynamic";

/** The old page per game: its board is on the one page now. */
export default async function Page({ params }: GamePageProps) {
  const locale = await pageLocale(params);
  const game = wicketsRankedGame((await params).game);
  if (!game) notFound();
  redirect(`/${locale}/wickets/leaderboards?game=${game.id}`);
}
