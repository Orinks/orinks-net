import type { ReactNode } from "react";
import { PageHeader } from "@/components/PageHeader";
import { ProjectLanding } from "@/components/ProjectLanding";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { UnavailableDownloads } from "@/components/UnavailableDownloads";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { localizeProject } from "@/lib/project-pages";
import { getProject } from "@/lib/site";

// The app pages and their downloads pages, in any language. The apps
// themselves are in English; a translated page says so once, beside the
// downloads.

type PageProps = { locale?: Locale };
type ProjectsT = Translator<"projects">;

function project(locale: Locale, href: string) {
  return localizeProject(locale, getProject(href)!);
}

export function AppLanding({ href, locale = "en" }: PageProps & { href: string }) {
  // AccessiClock has nothing to download yet, so there is no language to name.
  return <ProjectLanding englishOnly={href !== "/accessiclock"} locale={locale} project={project(locale, href)} />;
}

export function AccessiClockDownloadsPage({ locale = "en" }: PageProps) {
  return <UnavailableDownloads locale={locale} project={project(locale, "/accessiclock")} />;
}

/** The top of a downloads page: its title, its own text, and the way back. */
function DownloadsIntro({
  t,
  title,
  href,
  intro,
  children,
}: {
  t: ProjectsT;
  title: string;
  href: string;
  intro?: string;
  children: ReactNode;
}) {
  const back = linkTo(t.locale, href, t("downloadsPage.back", { project: title }));
  return (
    <>
      <PageHeader title={t("downloadsPage.title", { project: title })} intro={intro} />
      <Section>
        {children}
        {t.locale !== "en" ? <p>{t("landing.englishOnly", { project: title })}</p> : null}
        <p>
          <a href={back.href}>{back.label}</a>
        </p>
      </Section>
    </>
  );
}

const strong = { strong: (chunks: ReactNode) => <strong>{chunks}</strong> };

export function AccessiWeatherDownloadsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <DownloadsIntro href="/accessiweather" intro={t("accessiweather.downloads.intro")} t={t} title="AccessiWeather">
        <p>{t("accessiweather.downloads.choose")}</p>
        <p>{t.rich("accessiweather.downloads.appImage", strong)}</p>
        <p>{t("accessiweather.downloads.tarball")}</p>
      </DownloadsIntro>
      <ReleaseDownloads locale={locale} productName="AccessiWeather" repo="AccessiWeather" />
    </>
  );
}

export function PortkeyDropDownloadsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <DownloadsIntro href="/portkeydrop" intro={t("portkeydrop.downloads.intro")} t={t} title="PortkeyDrop">
        <p>{t("portkeydrop.downloads.choose")}</p>
        <p>{t.rich("portkeydrop.downloads.appImage", strong)}</p>
        <p>{t("portkeydrop.maintainerNote")}</p>
      </DownloadsIntro>
      {/* PortkeyDrop's release workflow no longer announces builds to this site. */}
      <ReleaseDownloads buildNotifications={false} locale={locale} productName="PortkeyDrop" repo="PortkeyDrop" />
    </>
  );
}

export function StationScoutDownloadsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <DownloadsIntro href="/station-scout" intro={t("station-scout.downloads.intro")} t={t} title="Station Scout">
        <p>{t("station-scout.downloads.choose")}</p>
      </DownloadsIntro>
      <ReleaseDownloads locale={locale} productName="Station Scout" repo="station-scout" />
    </>
  );
}

export function SpectraDownloadsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <DownloadsIntro href="/spectra" t={t} title="Spectra">
        <p>{t("spectra.downloads.body")}</p>
      </DownloadsIntro>
      <ReleaseDownloads locale={locale} productName="Spectra" repo="Spectra" />
    </>
  );
}

function AccessiSkyLinks({ t, releaseFirst }: { t: ProjectsT; releaseFirst: boolean }) {
  const repo = linkTo(t.locale, "https://github.com/Orinks/AccessiSky", t("accessisky.repo"));
  const release = linkTo(t.locale, "https://github.com/Orinks/AccessiSky/releases/tag/v0.2.0", t("accessisky.release"));
  const links = [
    <li key="repo">
      <a href={repo.href}>{repo.label}</a>
    </li>,
    <li key="release">
      <a href={release.href}>{release.label}</a>
    </li>,
  ];
  return <ul>{releaseFirst ? links.reverse() : links}</ul>;
}

export function AccessiSkyPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  return (
    <>
      <PageHeader title="AccessiSky" intro={t("accessisky.intro")} />
      <Section>
        <p>{t("accessisky.archived")}</p>
        <p>{t("accessisky.oldDownloads")}</p>
        {locale !== "en" ? <p>{t("landing.englishOnly", { project: "AccessiSky" })}</p> : null}
        <AccessiSkyLinks releaseFirst={false} t={t} />
      </Section>
    </>
  );
}

export function AccessiSkyDownloadsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "projects");
  const back = linkTo(locale, "/accessisky", t("downloadsPage.back", { project: "AccessiSky" }));
  return (
    <>
      <PageHeader title={t("downloadsPage.title", { project: "AccessiSky" })} intro={t("accessisky.intro")} />
      <Section>
        <p>{t("accessisky.downloads.body")}</p>
        {locale !== "en" ? <p>{t("landing.englishOnly", { project: "AccessiSky" })}</p> : null}
        <AccessiSkyLinks releaseFirst t={t} />
        <p>
          <a href={back.href}>{back.label}</a>
        </p>
      </Section>
    </>
  );
}
