import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { anyApi } from "convex/server";
import { PageText } from "@/components/i18n/PageText";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { getConvexClient } from "@/lib/convex";
import { convexRecords } from "@/lib/games/records";
import { gamesServerSecret } from "@/lib/games/stores";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { isTranslatedPage, languageAlternates } from "@/lib/i18n/pages";
import { readPlayerPage, type PlayerPage } from "@/lib/wickets-profile";
import { GamesProviders } from "@/app/(en)/games/connect/providers";
import { HidePage } from "@/app/(en)/wickets/players/[player]/hide-page";
import { PlayerPageView } from "@/app/(en)/wickets/players/[player]/player-page-view";

type Loaded = { page: PlayerPage } | { hidden: string } | null;

async function load(name: string): Promise<Loaded> {
  const client = getConvexClient();
  const secret = gamesServerSecret();
  if (!client || !secret) return null;
  const player = await client.query(anyApi.games.playerForPage, { secret, name });
  if (!player) return null;
  // Names are already public on the boards, so a hidden page says so,
  // which also lets its owner show it again.
  if (player.hidden) return { hidden: player.name };
  return { page: await readPlayerPage(convexRecords(client, secret, "wickets"), player, Date.now()) };
}

function decode(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return "";
  }
}

export function playerMetadata(raw: string, locale: Locale = "en"): Metadata {
  const name = decode(raw);
  if (!name) return { robots: { index: false } };
  const path = `/wickets/players/${raw}`;
  return {
    title: getTranslator(locale, "wickets")("player.title", { name }),
    robots: { index: false },
    alternates: isTranslatedPage(path) ? languageAlternates(path) : undefined,
  };
}

/** A Wicket's player's page, in any language. `raw` is the address's name. */
export async function WicketsPlayerPage({ raw, locale = "en" }: { raw: string; locale?: Locale }) {
  const t = getTranslator(locale, "wickets");
  const name = decode(raw);
  const loaded = name ? await load(name) : null;
  if (!loaded) notFound();
  const shown = "page" in loaded ? loaded.page.name : loaded.hidden;
  const boards = linkTo(locale, "/wickets/leaderboards", t("player.boards"));
  return (
    <>
      {"page" in loaded ? (
        <PlayerPageView locale={locale} page={loaded.page} />
      ) : (
        <>
          <PageHeader title={loaded.hidden} />
          <Section>
            <p>{t("player.hidden")}</p>
          </Section>
        </>
      )}
      <GamesProviders>
        <PageText locale={locale} namespaces={["wickets"]}>
          <HidePage name={shown} />
        </PageText>
      </GamesProviders>
      <Section>
        <p>
          <Link href={boards.href}>{boards.label}</Link>
        </p>
      </Section>
    </>
  );
}
