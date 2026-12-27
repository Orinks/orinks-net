import { unstable_noStore as noStore } from "next/cache";
import { ButtonLink } from "@/components/ButtonLink";
import { BuildNotificationSignup } from "@/components/BuildNotificationSignup";
import {
  getReleaseGroups,
  freightFateChannel,
  downloadAssetKind,
  listedDownloadAssets,
  releaseTitle,
  repoSlug,
  selectedDownloadAssets,
  type GitHubRelease,
} from "@/lib/github";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";

/** A link label for a GitHub page, which is English: says so on a translated page. */
function onGitHub(t: Translator<"downloads">, label: string) {
  return linkTo(t.locale, "https://github.com/", label).label;
}

/** What a product calls its pre-release builds. */
export type PrereleaseKind = "nightly" | "beta" | "preview";

type ReleaseDownloadsProps = {
  repo: "AccessiWeather" | "PortkeyDrop" | "station-scout" | "Freight-Fate" | "saltwake" | "Spectra" | "wickets" | "freight-fate-dispatch";
  productName: string;
  prerelease?: PrereleaseKind;
  buildNotifications?: boolean;
  // False when the page's own title already says "downloads": the list then
  // starts at the release, and every heading in it moves up one level.
  heading?: boolean;
  locale?: Locale;
};

type DownloadsT = Translator<"downloads">;

// GitHub names a pre-release "Developer snapshot ..."; the page shows the
// product's own word for it. Release names are English, on every page.
const PRERELEASE_NAME: Record<PrereleaseKind, string> = {
  nightly: "Nightly build",
  beta: "Beta release",
  preview: "Preview snapshot",
};

function assetLabel(t: DownloadsT, assetName: string) {
  const kind = downloadAssetKind(assetName);
  return kind ? t(`asset.${kind.kind}`, { arch: kind.architecture }) : assetName;
}

// The page's language; English keeps the "en-US" it always had.
function formatDate(t: DownloadsT, date: string | null) {
  if (!date) {
    return t("release.unknownDate");
  }

  return new Intl.DateTimeFormat(t.locale === "en" ? "en-US" : t.lang, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(date));
}

// Keep the platform first when browsing links outside their release headings.
function ChannelSuffix({ label }: { label?: string }) {
  return label ? <span className="sr-only">, {label}</span> : null;
}

function DownloadList({ release, t, channel }: { release: GitHubRelease; t: DownloadsT; channel?: string }) {
  const downloadable = selectedDownloadAssets(release.assets);
  const assets = listedDownloadAssets(downloadable);
  // The hidden updater copy's downloads are real installs, so they still count.
  const totalDownloads = downloadable.reduce((count, asset) => count + asset.download_count, 0);

  if (assets.length === 0) {
    return (
      <p>
        <a href={release.html_url}>
          {onGitHub(t, t("release.assetsOnGitHub"))}
          <ChannelSuffix label={channel} />
        </a>
      </p>
    );
  }

  return (
    <>
      <ul className="grid gap-3 p-0 sm:grid-cols-2" role="list">
        {assets.map((asset) => (
          <li className="list-none" key={asset.browser_download_url}>
            <a
              className="block rounded-md border border-line bg-white px-4 py-3 font-semibold text-action hover:border-action hover:bg-sky-50 focus:outline-none focus:ring-4 focus:ring-sky-600"
              href={asset.browser_download_url}
            >
              {assetLabel(t, asset.name)}
              <ChannelSuffix label={channel} />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm font-semibold text-slate-700">
        {t("release.totalDownloads", { count: totalDownloads })}
      </p>
    </>
  );
}

function rebaseNoteHeadings(html: string, minimumLevel: 3 | 4 | 5) {
  const levels = Array.from(html.matchAll(/<h([1-6])\b/gi), (match) => Number(match[1]));

  if (levels.length === 0) {
    return html;
  }

  const offset = minimumLevel - Math.min(...levels);

  return html.replace(/<(\/?)h([1-6])(\b[^>]*)>/gi, (_match, closing, level, attributes) => {
    const rebasedLevel = Math.min(6, Number(level) + offset);
    return `<${closing}h${rebasedLevel}${attributes}>`;
  });
}

function Notes({
  release,
  headingLevel,
  title,
  t,
  channel,
}: {
  release: GitHubRelease;
  headingLevel: 3 | 4 | 5;
  title: string;
  t: DownloadsT;
  channel?: string;
}) {
  // Release notes are written in English. On a translated page they are
  // marked so, once for the whole block, and the disclosure says so.
  const translated = t.locale !== "en";

  if (!(release.body_html || release.body)?.trim()) {
    return null;
  }

  // Rendering failed for this request. Dumping the raw markdown here used to
  // leave screen reader users with no headings or lists, literal "##" and "-"
  // read aloud, and dead link text, so point at the properly marked up notes
  // instead. Kept outside <details> so the failure is not hidden behind a
  // disclosure that promises notes it cannot show.
  if (!release.body_html) {
    return (
      <p className="mt-5 text-sm leading-6 text-slate-700">
        {t("release.notesFailed")}{" "}
        <a className="font-semibold text-action underline" href={release.html_url}>
          {onGitHub(t, t("release.notesOnGitHub", { title: channel ?? title }))}
        </a>
        .
      </p>
    );
  }

  return (
    <details className="mt-5 rounded-md border border-line bg-white p-4">
      <summary className="cursor-pointer list-none font-semibold text-ink [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2">
        {translated ? t("release.notesInEnglish") : t("release.notes")}
        <ChannelSuffix label={channel} />
      </summary>
      <div
        className="prose mt-4 max-w-none text-sm leading-6 text-slate-700"
        lang={translated ? "en" : undefined}
        dangerouslySetInnerHTML={{ __html: rebaseNoteHeadings(release.body_html, headingLevel) }}
      />
    </details>
  );
}

function prereleaseTitle(release: GitHubRelease, kind: PrereleaseKind) {
  return releaseTitle(release).replace(/^Developer snapshot\b/u, PRERELEASE_NAME[kind]);
}

function ReleaseCard({ release, channel, heading, t }: {
  release: GitHubRelease;
  channel?: "stable" | "beta" | "alpha";
  heading: boolean;
  t: DownloadsT;
}) {
  const Heading = heading ? "h3" : "h2";
  const label = channel && (channel === "stable" ? t("release.stable") : t(`release.latest.${channel}`));
  const title = releaseTitle(release);
  return (
    <article className={`rounded-lg border border-line p-5 ${release.prerelease ? "bg-white" : "bg-soft-green"}`}>
      {label ? (
        <>
          <Heading className="text-xl font-bold text-ink" id={channel}>{label}</Heading>
          <p className="mt-1 font-semibold" lang="en">{title}</p>
        </>
      ) : (
        <>
          <p className="font-semibold text-emerald-900">{t("release.stable")}</p>
          <Heading className="mt-1 text-xl font-bold text-ink" lang="en">{title}</Heading>
        </>
      )}
      <p className="mt-1 text-sm text-slate-700">
        {t("release.published", { date: formatDate(t, release.published_at) })}
      </p>
      <div className="mt-4">
        <DownloadList release={release} t={t} channel={label} />
      </div>
      <div className="mt-4">
        <ButtonLink href={release.html_url} variant="secondary">
          {onGitHub(t, t("release.viewFull"))}
          <ChannelSuffix label={label} />
        </ButtonLink>
      </div>
      <Notes headingLevel={heading ? 4 : 3} release={release} t={t} title={title} channel={label} />
    </article>
  );
}

export async function ReleaseDownloads({
  repo,
  productName,
  prerelease = "nightly",
  buildNotifications = true,
  heading = true,
  locale = "en",
}: ReleaseDownloadsProps) {
  const t = getTranslator(locale, "downloads");
  const GroupHeading = heading ? "h3" : "h2";
  const ReleaseHeading = heading ? "h4" : "h3";
  const separateChannels = repo === "Freight-Fate";

  try {
    const { stable, nightlies } = await getReleaseGroups(repo);

    return (
      <section
        className="space-y-6 py-8"
        aria-labelledby={heading ? `${repo.toLowerCase()}-downloads` : undefined}
      >
        {heading ? (
          <div>
            <h2 id={`${repo.toLowerCase()}-downloads`} className="text-2xl font-bold text-ink">
              {t("release.download", { product: productName })}
            </h2>
            {!separateChannels && stable && nightlies.length > 0 ? (
              <p className="mt-2 max-w-3xl text-slate-700">{t(`release.choose.${prerelease}`)}</p>
            ) : null}
          </div>
        ) : null}
        {buildNotifications && !separateChannels ? <BuildNotificationSignup productName={productName} /> : null}

        {stable ? (
          <ReleaseCard release={stable} channel={separateChannels ? "stable" : undefined} heading={heading} t={t} />
        ) : nightlies.length === 0 ? (
          <p>{t("release.noStable")}</p>
        ) : null}

        {separateChannels ? nightlies.map((release) => {
          const channel = freightFateChannel(release.tag_name);
          return channel ? (
            <ReleaseCard key={release.tag_name} release={release} channel={channel} heading={heading} t={t} />
          ) : null;
        }) : nightlies.length > 0 ? (
          <div>
            <GroupHeading className="mb-3 text-xl font-bold text-ink">{t(`release.latest.${prerelease}`)}</GroupHeading>
            <div className="space-y-4">
              {nightlies.map((release) => (
                <article className="rounded-lg border border-line bg-white p-5" key={release.tag_name}>
                  <ReleaseHeading className="text-lg font-bold text-ink">
                    {prereleaseTitle(release, prerelease)}
                  </ReleaseHeading>
                  <p className="mt-1 text-sm text-slate-700">
                    {t("release.published", { date: formatDate(t, release.published_at) })}
                  </p>
                  <div className="mt-4">
                    <DownloadList release={release} t={t} />
                  </div>
                  <p className="mt-4">
                    <a href={release.html_url}>
                      {onGitHub(t, t(`release.full.${prerelease}`, { title: prereleaseTitle(release, prerelease) }))}
                    </a>
                  </p>
                  <Notes
                    headingLevel={heading ? 5 : 4}
                    release={release}
                    t={t}
                    title={prereleaseTitle(release, prerelease)}
                  />
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {buildNotifications && separateChannels ? <BuildNotificationSignup productName={productName} /> : null}
      </section>
    );
  } catch (error) {
    console.error("Unable to load GitHub releases", error);
    // Keep this render out of the page cache. Stored, it would stand in for
    // the downloads page until the page's own revalidate window ran out
    // (five minutes on Freight Fate's), long after GitHub had recovered. The
    // next visitor asks again; github.ts already spaces those asks out.
    noStore();

    return (
      <section className="rounded-lg border border-amber-300 bg-soft-gold p-5">
        <h2 className="text-xl font-bold text-ink">{t("release.unavailable.title")}</h2>
        <p className="mt-2 text-slate-800">{t("release.unavailable.body", { product: productName })}</p>
        <p className="mt-4">
          <a href={`https://github.com/${repoSlug(repo)}/releases`}>{onGitHub(t, t("release.unavailable.link"))}</a>
        </p>
      </section>
    );
  }
}
