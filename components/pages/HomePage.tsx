import Link from "next/link";
import { GameSpotlights } from "@/components/GameFeature";
import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { RecentUpdates } from "@/components/RecentUpdates";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getMessages, getTranslator } from "@/lib/i18n/messages";
import { projectSummaries } from "@/lib/site";

/** The home page, in any language (`/` and `/es`, `/ja` ...). */
export function HomePage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "home");
  const taglines = getMessages(locale, "projects") as Record<string, string>;
  const projects = linkTo(locale, "/projects", t("browseProjects"));
  const games = linkTo(locale, "/games", t("browseGames"));

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />

      <Section>
        <p>
          {t.rich("who", {
            youtube: (chunks) => <a href="https://youtube.com/orinks">{chunks}</a>,
            twitch: (chunks) => <a href="https://twitch.tv/orinks1">{chunks}</a>,
            stories: (chunks) => <a href="https://storiesonline.net/a/orinks">{chunks}</a>,
          })}
        </p>
        <p>
          {t.rich("visit", {
            about: (chunks) => {
              const about = linkTo(locale, "/about", String(chunks));
              return <Link href={about.href}>{about.label}</Link>;
            },
          })}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={projects.href}>{projects.label}</ButtonLink>
          <ButtonLink href={games.href} variant="secondary">
            {games.label}
          </ButtonLink>
        </div>
      </Section>

      <GameSpotlights locale={locale} />
      {/* Last.fm now requires a paid Pro plan for the API key owner (HTTP 403,
          error 33), so Music updates lists recent Spotify playlist adds instead. */}
      <RecentUpdates includeLastFmTracks={false} includeSpotifyPlaylists locale={locale} />

      <section className="py-8" aria-labelledby="featured-projects">
        <h2 className="mb-4 text-2xl font-bold text-ink" id="featured-projects">
          {t("featured")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {/* Projects handed to another maintainer keep their page but are not featured. */}
          {projectSummaries
            .filter((project) => !project.maintainerNote)
            .slice(0, 4)
            .map((project) => {
              const link = linkTo(locale, project.href, project.title);
              const tagline = (
                <p className="mt-2 leading-7 text-slate-700">
                  {taglines[`${project.href.slice(1)}.tagline`] ?? project.tagline}
                </p>
              );
              if (link.english) {
                // A heading that ends in "(in English)" would be read on every
                // move by heading; the note goes on a link of its own instead.
                const pageLink = linkTo(locale, project.href, t("projectPage", { project: project.title }));
                return (
                  <article className="rounded-lg border border-line bg-white p-5" key={project.href}>
                    <h3 className="text-xl font-bold">{project.title}</h3>
                    {tagline}
                    <p className="mt-3">
                      <Link className="font-semibold text-action hover:text-action-dark" href={pageLink.href}>
                        {pageLink.label}
                      </Link>
                    </p>
                  </article>
                );
              }
              return (
                <article className="rounded-lg border border-line bg-white p-5" key={project.href}>
                  <h3 className="text-xl font-bold">
                    <Link className="text-action hover:text-action-dark" href={link.href}>
                      {link.label}
                    </Link>
                  </h3>
                  {tagline}
                </article>
              );
            })}
        </div>
      </section>
    </>
  );
}
