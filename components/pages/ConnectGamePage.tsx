import { ConnectGate } from "@/app/(en)/games/connect/connect-client";
import { GamesProviders } from "@/app/(en)/games/connect/providers";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import { GAMES } from "@/lib/games/registry";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/**
 * Where a player types the code a game speaks, in any language. `code` is
 * read on the server so the field is filled on first paint, as on the
 * Freight Fate activation page.
 */
export function ConnectGamePage({ code, locale = "en" }: { code: string; locale?: Locale }) {
  const t = getTranslator(locale, "connect");
  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} intro={t("intro")} />
      <PageText locale={locale} namespaces={["connect"]}>
        <GamesProviders>
          <ConnectGate
            initialCode={code}
            titles={Object.fromEntries(Object.values(GAMES).map((game) => [game.id, game.title]))}
          />
        </GamesProviders>
      </PageText>
    </div>
  );
}
