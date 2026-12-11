import { PageHeader } from "@/components/PageHeader";
import { RecentUpdates } from "@/components/RecentUpdates";
import type { Locale } from "@/lib/i18n/locales";
import { formatDateTime, getTranslator, type Translator } from "@/lib/i18n/messages";
import { formatAnnouncementDate, type WhatsNewEntry } from "@/lib/whats-new";

type PagesT = Translator<"site-pages">;

// The 10 newest stay expanded and reachable by heading navigation; older
// entries live in one native disclosure (a11y consult).
const EXPANDED_COUNT = 10;

// Entries are written in English and stay English on every page; a
// translated page marks them, and gives the date in its own language.
function Announcement({ entry, t }: { entry: WhatsNewEntry; t: PagesT }) {
  const lang = t.locale === "en" ? undefined : "en";
  const date =
    t.locale === "en"
      ? formatAnnouncementDate(entry.date)
      : formatDateTime(t.locale, `${entry.date}T00:00:00Z`, { dateStyle: "long", timeZone: "UTC" });
  return (
    <article className="rounded-lg border border-line bg-white p-5">
      <h3 className="text-xl font-bold text-ink" id={entry.id} lang={lang}>
        {entry.title}
      </h3>
      <p className="mt-1 text-sm font-semibold text-slate-600">
        {lang ? <span lang="en">{entry.project}</span> : entry.project} ·{" "}
        <time dateTime={entry.date}>{date}</time>
      </p>
      {entry.body.map((paragraph, index) => (
        <p className="mt-3 leading-7 text-slate-700" key={index} lang={lang}>
          {paragraph}
        </p>
      ))}
      {entry.link ? (
        <p className="mt-3">
          <a className="font-semibold text-action hover:text-action-dark" href={entry.link.href} lang={lang}>
            {entry.link.label}
          </a>
        </p>
      ) : null}
    </article>
  );
}

/** The What's New page, in any language. The RSS feed stays English. */
export async function WhatsNewPage({ entries, locale = "en" }: { entries: WhatsNewEntry[]; locale?: Locale }) {
  const t = getTranslator(locale, "site-pages");
  const expanded = entries.slice(0, EXPANDED_COUNT);
  const older = entries.slice(EXPANDED_COUNT);

  return (
    <div className="space-y-4">
      <PageHeader intro={t("whatsNew.intro")} title={t("whatsNew.title")} />

      <p className="pt-4 leading-7 text-slate-700">
        {t.rich("whatsNew.feed", {
          feed: (chunks) => (
            <a className="font-semibold text-action hover:text-action-dark" href="/whats-new/feed.xml">
              {chunks}
            </a>
          ),
        })}
      </p>

      <section aria-labelledby="announcements" className="py-8">
        <h2 className="text-2xl font-bold text-ink" id="announcements">
          {t("whatsNew.announcements")}
        </h2>
        <div className="mt-4 space-y-4">
          {expanded.map((entry) => (
            <Announcement entry={entry} key={entry.id} t={t} />
          ))}
        </div>
        {older.length > 0 ? (
          // TODO(a11y review): when this archive goes live, deep links into a
          // closed <details> need an open-on-hash-match effect for browsers
          // without ancestor-details revealing.
          <details className="mt-4 rounded-lg border border-line bg-white p-5">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              {/* Heading inside the summary keeps the archive discoverable by
                  heading navigation, same as the feed categories. */}
              <h3 className="inline text-xl font-bold text-ink">{t("whatsNew.older", { count: older.length })}</h3>
            </summary>
            <div className="mt-4 space-y-4">
              {older.map((entry) => (
                <Announcement entry={entry} key={entry.id} t={t} />
              ))}
            </div>
          </details>
        ) : null}
      </section>

      <RecentUpdates
        categoriesOpen
        headingId="from-the-repositories"
        includeLastFmTracks={false}
        includeMastodon={false}
        intro={t("whatsNew.repos.intro")}
        locale={locale}
        title={t("whatsNew.repos.title")}
      />
    </div>
  );
}
