import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { getRecentUpdateCategories, type UpdateItem } from "@/lib/updates";

type HomeT = Translator<"home">;

// The page's language; English keeps the "en-US" it always had.
function intlLang(t: HomeT) {
  return t.locale === "en" ? "en-US" : t.lang;
}

function formatUpdateDate(t: HomeT, date: string) {
  return new Intl.DateTimeFormat(intlLang(t), {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
}

function formatScrobbleDate(t: HomeT, date: string) {
  return new Intl.DateTimeFormat(intlLang(t), {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: "America/New_York",
    timeZoneName: "short",
    year: "numeric",
  }).format(new Date(date));
}

function updateTimestamp(t: HomeT, item: UpdateItem) {
  if (item.kind === "track") {
    return t("updates.scrobbled", { date: formatScrobbleDate(t, item.publishedAt) });
  }

  if (item.kind === "playlist-track") {
    return t("updates.added", { date: formatScrobbleDate(t, item.publishedAt) });
  }

  if (item.kind === "mastodon-post") {
    return t("updates.posted", { date: formatScrobbleDate(t, item.publishedAt) });
  }

  return formatUpdateDate(t, item.publishedAt);
}

function kindLabel(t: HomeT, kind: UpdateItem["kind"]) {
  switch (kind) {
    case "release":
      return t("updates.kind.release");
    case "commit":
      return t("updates.kind.commit");
    case "track":
      return t("updates.kind.track");
    case "playlist-track":
      return t("updates.kind.playlistTrack");
    case "mastodon-post":
      return t("updates.kind.post");
  }
}

const CATEGORY_TITLE = {
  code: "updates.code",
  music: "updates.music",
  social: "updates.social",
} as const;

function UpdateRow({ item, t }: { item: UpdateItem; t: HomeT }) {
  // Titles and posts come from GitHub, Last.fm and Mastodon as written.
  const liveLang = t.locale === "en" ? undefined : "en";
  const title = item.href ? (
    <a className="text-action hover:text-action-dark" href={item.href}>
      {item.title}
    </a>
  ) : (
    item.title
  );

  return (
    <li className="border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h4 className="text-base font-bold text-ink" lang={liveLang}>{title}</h4>
        <p className="text-sm font-semibold text-slate-600">
          {kindLabel(t, item.kind)} · {item.source} · {updateTimestamp(t, item)}
        </p>
      </div>
      <p className="mt-1 leading-7 text-slate-700" lang={liveLang}>{item.description}</p>
    </li>
  );
}

type RecentUpdatesProps = {
  includeCode?: boolean;
  includeLastFmTracks?: boolean;
  includeMastodon?: boolean;
  includeSpotifyPlaylists?: boolean;
  intro?: string;
  /** Section heading text; parameterized so other pages can host the feed. */
  title?: string;
  /** Section heading id — must be unique per page (a11y review). */
  headingId?: string;
  /** Open every category disclosure — for pages showing a single category. */
  categoriesOpen?: boolean;
  locale?: Locale;
};

export async function RecentUpdates({
  includeCode = true,
  includeLastFmTracks = true,
  includeMastodon = true,
  includeSpotifyPlaylists = false,
  intro,
  title,
  headingId = "recent-updates",
  categoriesOpen = false,
  locale = "en",
}: RecentUpdatesProps = {}) {
  const t = getTranslator(locale, "home");
  const categories = await getRecentUpdateCategories({
    includeCode,
    includeLastFmTracks,
    includeMastodon,
    includeSpotifyPlaylists,
  });

  return (
    <section className="py-8" aria-labelledby={headingId}>
      <div className="mb-4 max-w-3xl">
        <h2 className="text-2xl font-bold text-ink" id={headingId}>
          {title ?? t("updates.title")}
        </h2>
        <p className="mt-2 leading-7 text-slate-700">{intro ?? t("updates.intro")}</p>
      </div>

      <div className="space-y-4">
        {categories.map((category) => (
          <details
            className="rounded-lg border border-line bg-white p-5"
            key={category.id}
            open={categoriesOpen || category.defaultOpen}
          >
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              {/* Heading inside the summary keeps category names reachable by
                  heading navigation (h2 → h3 → h4, no skipped level). */}
              <h3 className="inline text-xl font-bold text-ink">{t(CATEGORY_TITLE[category.id])}</h3>
            </summary>
            {category.items.length > 0 ? (
              <ul className="mt-4 p-0">
                {category.items.map((item) => (
                  <UpdateRow
                    item={item}
                    t={t}
                    key={`${item.kind}-${item.source}-${item.publishedAt}-${item.title}`}
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-md border border-line bg-slate-50 p-4 text-slate-700">
                {t(category.unavailableKey)}
              </p>
            )}
          </details>
        ))}
      </div>
    </section>
  );
}
