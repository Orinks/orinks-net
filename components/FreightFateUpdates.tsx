import { easternDateTime } from "@/lib/freight-fate-presence-text";
import Link from "next/link";
import { FreightFateEventLink } from "@/components/FreightFateEventLink";
import { freightFateEventFragment } from "@/lib/freight-fate-fragments";
import { getFreightFatePublicUpdates } from "@/lib/freight-fate-online";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";

export type UpdatesCursor = { occurredAt: number; eventId: string };
type PublicUpdate = {
  _id: string; driverId: string; displayName: string; eventId: string;
  eventType: string; summary: string; occurredAt: number;
};

export function parseUpdatesCursor(value: string | undefined): UpdatesCursor | undefined {
  if (!value) return undefined;
  const separator = value.indexOf(":");
  if (separator < 1) return undefined;
  const occurredAt = Number(value.slice(0, separator));
  const eventId = value.slice(separator + 1);
  return Number.isSafeInteger(occurredAt) && eventId.length > 0 && eventId.length <= 96
    ? { occurredAt, eventId }
    : undefined;
}

function Time({ value, lang }: { value: number; lang: string }) {
  const visible = easternDateTime(lang, value);
  return <time dateTime={new Date(value).toISOString()}>{visible}</time>;
}

function eventLabel(value: string) {
  return value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

/** One update's heading: the driver's name, linked, then what happened. A
 * translated page names the event types the site records; any other stays
 * in English, marked. */
function UpdateHeading({ t, event }: { t: Translator<"ff-drivers">; event: PublicUpdate }) {
  const profile = <Link href={localeHref(t.locale, `/freight-fate/drivers/${event.driverId}`).href}>{event.displayName}</Link>;
  if (t.locale === "en") return <>{profile}{`: ${eventLabel(event.eventType)}`}</>;
  const key = `event.${event.eventType}` as Parameters<typeof t>[0];
  const named = t(key);
  if (named === key) return <>{profile}{getTranslator(t.locale, "ff-board")("board.afterName")}<span lang="en">{eventLabel(event.eventType)}</span></>;
  return t.rich("updates.itemHeading", { driver: () => profile }, { name: "", event: named });
}

export async function FreightFateUpdates({ cursor, limit = 10, compact = false, locale = "en" }: {
  cursor?: UpdatesCursor; limit?: number; compact?: boolean; locale?: Locale;
}) {
  const t = getTranslator(locale, "ff-drivers");
  const lang = locale === "en" ? "en-US" : langTag(locale);
  const updatesPath = localeHref(locale, "/freight-fate/updates").href;
  let result = null;
  try {
    result = await getFreightFatePublicUpdates(limit, cursor);
  } catch {
    result = null;
  }
  const content = <>
      {!result ? <p>{t("updates.unavailable")}</p> : result.updates.length === 0 ? (
        <p>{t("updates.none")}</p>
      ) : (
        <ol className="space-y-4">
          {result.updates.map((event: PublicUpdate) => {
            const headingId = `update-${freightFateEventFragment(`${event.driverId}:${event.eventId}`)}`;
            return <li key={event._id}>
              <article aria-labelledby={headingId} className="rounded border border-line-strong p-4">
                <h3 className="text-lg font-bold" id={headingId}>
                  <UpdateHeading event={event} t={t} />
                </h3>
                <p>
                  <FreightFateEventLink
                    fragment={freightFateEventFragment(event.eventId)}
                    href={localeHref(locale, `/freight-fate/drivers/${event.driverId}/road-journal`).href}
                  >
                    {locale === "en" ? event.summary : <span lang="en">{event.summary}</span>}
                  </FreightFateEventLink>
                </p>
                <p className="text-slate-700"><Time lang={lang} value={event.occurredAt} /></p>
              </article>
            </li>;
          })}
        </ol>
      )}
      {cursor || result?.nextBefore || compact ? (
      <nav aria-label={t("updates.paginationLabel")} className="mt-6 flex flex-wrap gap-4">
        {cursor ? <Link href={updatesPath}>{t("updates.backNewest")}</Link> : null}
        {result?.nextBefore ? (
          <Link href={`${updatesPath}?before=${encodeURIComponent(`${result.nextBefore.occurredAt}:${result.nextBefore.eventId}`)}`}>{t("updates.older")}</Link>
        ) : null}
        {compact ? <Link href={updatesPath}>{t("updates.viewAll")}</Link> : null}
      </nav>
      ) : null}
    </>;
  if (compact) {
    return <section aria-labelledby="public-driver-updates-heading" className="my-8">
      <h2 className="mb-4 text-2xl font-bold text-ink" id="public-driver-updates-heading">{t("updates.compactHeading")}</h2>
      <details className="rounded-lg border border-line bg-white p-5">
        <summary className="cursor-pointer font-semibold text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-600">
          {t("updates.show")}
        </summary>
        <div className="mt-5">{content}</div>
      </details>
    </section>;
  }
  return <section aria-labelledby="freight-fate-updates-heading" className="py-8">
    <h2 className="mb-4 text-2xl font-bold text-ink" id="freight-fate-updates-heading">{t("updates.heading")}</h2>
    {content}
  </section>;
}
