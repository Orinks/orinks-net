import { PageHeader } from "@/components/PageHeader";
import { RecentUpdates } from "@/components/RecentUpdates";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { embedUrl, featuredPlaylists, playlistUrl, snapshotPlaylists, type Playlist } from "@/lib/playlists";

type PagesT = Translator<"site-pages">;

// Playlist names are Spotify's, as given, so a translated page marks them
// as English.
function nameLang(t: PagesT) {
  return t.locale === "en" ? undefined : "en";
}

function description(t: PagesT, playlist: Playlist) {
  return t(`playlist.${playlist.id}` as Parameters<PagesT>[0]);
}

function OpenLink({ playlist, t }: { playlist: Playlist; t: PagesT }) {
  return (
    <a className="mt-3 inline-block font-semibold text-action hover:text-action-dark" href={playlistUrl(playlist.id)}>
      {t.rich(
        "playlists.open",
        { name: (chunks) => (t.locale === "en" ? chunks : <span lang="en">{chunks}</span>) },
        { title: playlist.title },
      )}
    </a>
  );
}

function PlaylistEmbed({ playlist, t }: { playlist: Playlist; t: PagesT }) {
  return (
    <article className="rounded-lg border border-line bg-white p-4 shadow-sm">
      <div className="mb-4">
        <h2 className="text-xl font-bold text-ink" lang={nameLang(t)}>
          {playlist.title}
        </h2>
        <p className="mt-2 leading-7 text-slate-700">{description(t, playlist)}</p>
        <OpenLink playlist={playlist} t={t} />
      </div>
      {playlist.embed !== false ? (
        <iframe
          aria-hidden="true"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="h-[152px] w-full rounded-lg border-0"
          loading="lazy"
          src={embedUrl(playlist.id)}
          tabIndex={-1}
          title={t("playlists.embedTitle", { title: playlist.title })}
        />
      ) : null}
    </article>
  );
}

/** The playlists page, in any language. */
export function PlaylistsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "site-pages");
  return (
    <>
      <PageHeader title={t("playlists.title")} intro={t("playlists.intro")} />

      <RecentUpdates
        includeCode={false}
        includeLastFmTracks={false}
        includeMastodon={false}
        includeSpotifyPlaylists
        intro={t("playlists.updatesIntro")}
        locale={locale}
      />

      <div className="grid gap-5 py-8 lg:grid-cols-2">
        {featuredPlaylists.map((playlist) => (
          <PlaylistEmbed key={playlist.id} playlist={playlist} t={t} />
        ))}
      </div>

      <section className="border-t border-line py-8">
        <div className="mb-5 max-w-3xl">
          <h2 className="text-2xl font-bold text-ink">{t("playlists.snapshots.title")}</h2>
          <p className="mt-2 leading-7 text-slate-700">{t("playlists.snapshots.intro")}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {snapshotPlaylists.map((playlist) => (
            <article className="rounded-lg border border-line bg-white p-5" key={playlist.id}>
              <h3 className="text-lg font-bold text-ink" lang={nameLang(t)}>
                {playlist.title}
              </h3>
              <p className="mt-2 leading-7 text-slate-700">{description(t, playlist)}</p>
              <OpenLink playlist={playlist} t={t} />
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
