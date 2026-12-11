import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { scorePhrase } from "@/lib/wickets-leaderboards";
import type { PlayerPage } from "@/lib/wickets-profile";

function Score({ value, t }: { value: number | null; t: Translator<"wickets"> }) {
  if (value === null) return <>{t("player.none")}</>;
  return <>{t.locale === "en" ? scorePhrase(value) : new Intl.NumberFormat(t.lang).format(value)}</>;
}

export function PlayerPageView({ page, locale = "en" }: { page: PlayerPage; locale?: Locale }) {
  const t = getTranslator(locale, "wickets");
  // Game names stay English on a translated page.
  const name = locale === "en" ? undefined : "en";
  return (
    <>
      <PageHeader title={page.name} />
      <Section>
        <h2 className="mb-4 text-2xl font-bold text-ink" id="ranked">{t("player.ranked")}</h2>
        {page.ranked.length === 0 ? (
          <p>{t("player.noRanked")}</p>
        ) : (
          <table aria-labelledby="ranked" className="w-full max-w-2xl table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-line-strong">
                <th className="py-2 pr-4" scope="col">{t("player.game")}</th>
                <th className="w-24 py-2 pr-4 text-right" scope="col">{t("player.daily")}</th>
                <th className="w-24 py-2 pr-4 text-right" scope="col">{t("player.weekly")}</th>
                <th className="w-24 py-2 text-right" scope="col">{t("player.monthly")}</th>
              </tr>
            </thead>
            <tbody>
              {page.ranked.map((row) => (
                <tr className="border-b border-line" key={row.label}>
                  <th className="break-words py-2 pr-4 font-normal" scope="row">
                    {locale === "en"
                      ? row.label
                      : t.rich(row.relaxed ? "player.relaxedRow" : "player.row", {
                          g: (inner) => <span lang="en">{inner}</span>,
                        }, { game: row.game })}
                  </th>
                  <td className="py-2 pr-4 text-right tabular-nums"><Score t={t} value={row.daily} /></td>
                  <td className="py-2 pr-4 text-right tabular-nums"><Score t={t} value={row.weekly} /></td>
                  <td className="py-2 text-right tabular-nums"><Score t={t} value={row.monthly} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
      {page.specials.length > 0 && (
        <Section title={t("player.specials")}>
          <ul className="list-disc pl-6">
            {page.specials.map((special) => (
              <li key={special} lang={name}>{special}</li>
            ))}
          </ul>
        </Section>
      )}
      {page.fromGame.length > 0 && (
        <Section>
          <h2 className="mb-4 text-2xl font-bold text-ink" id="from-game">{t("player.fromGame")}</h2>
          <p id="from-game-note">{t("player.fromGameNote")}</p>
          <table aria-describedby="from-game-note" aria-labelledby="from-game" className="w-full max-w-2xl table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-line-strong">
                <th className="py-2 pr-4" scope="col">{t("player.game")}</th>
                <th className="w-28 py-2 pr-4 text-right" scope="col">{t("player.best")}</th>
                <th className="w-28 py-2 text-right" scope="col">{t("player.unlocks")}</th>
              </tr>
            </thead>
            <tbody>
              {page.fromGame.map((row) => (
                <tr className="border-b border-line" key={row.name}>
                  <th className="break-words py-2 pr-4 font-normal" lang={name} scope="row">{row.name}</th>
                  <td className="py-2 pr-4 text-right tabular-nums"><Score t={t} value={row.best} /></td>
                  <td className="py-2 text-right tabular-nums">{row.unlocks ?? t("player.none")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </>
  );
}
