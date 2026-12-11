import { PageHeader } from "@/components/PageHeader";
import { FreightFateDriverDirectory } from "@/components/FreightFateDriverDirectory";
import { FreightFateUpdates, type UpdatesCursor } from "@/components/FreightFateUpdates";
import { PAPER_NAME, paperLink } from "@/lib/freight-fate-paper-page";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** /freight-fate/drivers in any language. */
export async function DriverDirectoryPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "ff-drivers");
  const paper = await paperLink();
  const paperTo = paper
    ? locale === "en"
      ? { href: paper.href, label: paper.label }
      : linkTo(locale, paper.href, getTranslator(locale, "freight-fate")("links.paper", { paper: PAPER_NAME }))
    : null;
  return (
    <div className="space-y-8">
      <PageHeader intro={t("directory.intro")} title={t("directory.title")} />
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold prose-li:my-1">
        {paperTo ? <p><a href={paperTo.href}>{paperTo.label}</a></p> : null}
        <FreightFateDriverDirectory locale={locale} />
      </div>
    </div>
  );
}

/** /freight-fate/updates in any language. The updates themselves are the
 * game's English summaries. */
export function UpdatesPage({ cursor, locale = "en" }: { cursor?: UpdatesCursor; locale?: Locale }) {
  const t = getTranslator(locale, "ff-drivers");
  return (
    <div className="space-y-8">
      <PageHeader title={t("updates.title")} />
      <FreightFateUpdates cursor={cursor} limit={20} locale={locale} />
    </div>
  );
}
