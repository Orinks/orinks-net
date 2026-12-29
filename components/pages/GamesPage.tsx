import { GameSpotlights } from "@/components/GameFeature";
import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type MessageKey } from "@/lib/i18n/messages";
import { worldTour, worldTourRelease } from "@/lib/santas-world-tour-release";
import { gameSummaries, type GameSummary } from "@/lib/site";

/** The text of a game's summary or link in the page's language. */
function gameText(locale: Locale, game: GameSummary, key: string) {
  const t = getTranslator(locale, game.summaryNamespace);
  return t(key as MessageKey<typeof game.summaryNamespace>);
}

/** The Games page, in any language. Game names stay English. */
export function GamesPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "games");
  const translated = locale !== "en";
  const connect = linkTo(locale, "/games/connect", getTranslator(locale, "connect")("title"));
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="pt-6">
        <ButtonLink href={connect.href} variant="secondary">
          {connect.label}
        </ButtonLink>
      </div>
      <GameSpotlights locale={locale} />
      <div className="grid gap-4 py-8 md:grid-cols-2">
        {worldTourRelease && <WorldTourCard locale={locale} />}
        {gameSummaries.map((game) => {
          const primary = linkTo(locale, game.primaryHref, t(game.primaryKey, { game: game.title }));
          const details = linkTo(locale, game.href, t("card.details", { game: game.title }));
          return (
            <article className="rounded-lg border border-line bg-white p-5" key={game.href}>
              <h2 className="text-xl font-bold text-ink" lang={translated ? "en" : undefined}>
                {game.title}
              </h2>
              <p className="mt-2 leading-7 text-slate-700">
                {translated ? gameText(locale, game, game.summaryKey) : game.summary}
                {translated && game.playedInEnglish ? ` ${t("card.inEnglish")}` : null}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href={primary.href}>{primary.label}</ButtonLink>
                <ButtonLink href={details.href} variant="secondary">
                  {details.label}
                </ButtonLink>
                {game.links.map((link) => {
                  const label = translated && link.key ? gameText(locale, game, link.key) : link.label;
                  const target = linkTo(locale, link.href, t("card.link", { game: game.title, link: label }));
                  return (
                    <ButtonLink href={target.href} key={link.href} variant="secondary">
                      {target.label}
                    </ButtonLink>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function WorldTourCard({ locale }: { locale: Locale }) {
  const t = getTranslator(locale, "games");
  const details = linkTo(locale, worldTour.href, t("card.details", { game: worldTour.title }));
  const downloads = linkTo(locale, `${worldTour.href}#download`, t("card.downloads", { game: worldTour.title }));
  return (
    <article className="rounded-lg border border-line bg-white p-5">
      <h2 className="text-xl font-bold text-ink" lang={locale === "en" ? undefined : "en"}>{worldTour.title}</h2>
      <p className="mt-2 leading-7 text-slate-700" lang={locale === "en" ? undefined : "en"}>{worldTour.summary}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href={downloads.href}>{downloads.label}</ButtonLink>
        <ButtonLink href={details.href} variant="secondary">{details.label}</ButtonLink>
      </div>
    </article>
  );
}
