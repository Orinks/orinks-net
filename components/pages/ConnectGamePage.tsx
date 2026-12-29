import { ConnectGate } from "@/app/(en)/games/connect/connect-client";
import { FREIGHT_FATE } from "@/app/(en)/games/connect/names";
import { GamesProviders } from "@/app/(en)/games/connect/providers";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import { GAMES } from "@/lib/games/registry";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** Freight Fate is not in GAMES: its accounts are its own drivers. */
const TITLES: Record<string, string> = {
  ...Object.fromEntries(Object.values(GAMES).map((game) => [game.id, game.title])),
  [FREIGHT_FATE]: "Freight Fate",
};

/** The `game` hint, when it names a game this page knows; anything else is ignored. */
export function connectHint(game: string | undefined) {
  return game !== undefined && Object.hasOwn(TITLES, game) ? game : null;
}

/**
 * Where a player types the code a game speaks, in any language: a Hearken
 * game's or Freight Fate's. `code` is read on the server so the field is
 * filled on first paint. `game` is the hint the address a game opens
 * carries; a code typed by hand has none, and the page works without it.
 */
export function ConnectGamePage({ code, game, locale = "en" }: { code: string; game?: string; locale?: Locale }) {
  const t = getTranslator(locale, "connect");
  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} intro={t("intro")} />
      {/* online: the Freight Fate driver and computer text, already translated
          for the setup page. */}
      <PageText locale={locale} namespaces={["connect", "online"]}>
        <GamesProviders>
          <ConnectGate game={connectHint(game)} initialCode={code} titles={TITLES} />
        </GamesProviders>
      </PageText>
    </div>
  );
}
