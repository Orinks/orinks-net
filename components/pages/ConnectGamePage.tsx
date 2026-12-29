import Link from "next/link";
import { ConnectGate } from "@/app/(en)/games/connect/connect-client";
import { GamesProviders } from "@/app/(en)/games/connect/providers";
import { PageHeader } from "@/components/PageHeader";
import { PageText } from "@/components/i18n/PageText";
import { GAMES } from "@/lib/games/registry";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/**
 * Where a player types the code a game speaks, in any language. `code` is
 * read on the server so the field is filled on first paint, as on the
 * Freight Fate activation page. Freight Fate's codes are its own and work
 * only on /activate, so players who land here with one get a link to it.
 */
export function ConnectGamePage({ code, locale = "en" }: { code: string; locale?: Locale }) {
  const t = getTranslator(locale, "connect");
  const freightFate = linkTo(locale, "/activate", t("freightFate"));
  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} intro={t("intro")} />
      <p>
        <Link className="font-semibold text-action underline hover:text-action-dark" href={freightFate.href}>{freightFate.label}</Link>
      </p>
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
