import type { Metadata } from "next";
import { WicketsLeaderboardsPage } from "@/components/pages/WicketsLeaderboardsPage";
import { languageAlternates } from "@/lib/i18n/pages";
import wickets from "@/messages/en/wickets.json";

export const metadata: Metadata = {
  title: wickets["boards.title"],
  description: wickets["boards.description"],
  alternates: languageAlternates("/wickets/leaderboards"),
};

// Read per request: the boards follow the current UTC period, and the
// preview check is a Worker variable, not a build value.
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: PageProps) {
  // Called, not rendered as an element, so the page resolves to its markup
  // (the tests render what it returns).
  return WicketsLeaderboardsPage({ search: (await searchParams) ?? {} });
}
