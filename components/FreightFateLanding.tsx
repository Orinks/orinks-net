import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { stableManual } from "@/lib/freight-fate-manual";
import { PAPER_NAME } from "@/lib/freight-fate-paper-page";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import type { ProjectPage } from "@/lib/site";

type FreightFateLandingProps = {
  project: ProjectPage;
  locale?: Locale;
};

type FreightFatePitchProps = FreightFateLandingProps & {
  /** The paper's link, when an edition is published. */
  paperLink?: { href: string; label: string } | null;
};

/** The introduction links to the dedicated downloads page and manuals.
 *
 * The live sections (drivers on duty, driver updates) follow this on the
 * page, and the features in FreightFatePitch come after them, so a returning
 * player reaches the downloads and the road without reading the pitch again.
 */
export function FreightFateIntro({ project, locale = "en" }: FreightFateLandingProps) {
  const t = getTranslator(locale, "freight-fate");
  const downloads = linkTo(locale, "/freight-fate/downloads", t("downloads"));
  const manual = linkTo(locale, "/freight-fate/user-manual", t("manual"));
  const stable = linkTo(locale, stableManual, t("stableManual"));
  return (
    <>
      <PageHeader title={project.title} intro={t("summary")} showSiteName={false} />
      <div className="flex flex-wrap gap-3 pt-8">
        <a className="self-center py-2 font-semibold text-action underline" href={downloads.href}>
          {downloads.label}
        </a>
        <ButtonLink href={manual.href} variant="secondary">
          {manual.label}
        </ButtonLink>
        <ButtonLink href={stable.href} variant="secondary">
          {stable.label}
        </ButtonLink>
      </div>
      <Section>
        <p>{t("platforms")}</p>
      </Section>
    </>
  );
}

/**
 * Where a translated page has the live drivers board and updates list on the
 * English page: links to the English drivers list and updates page, until
 * those are translated.
 */
/** The features, then the community and source links to close the page. */
export function FreightFatePitch({ project, paperLink, locale = "en" }: FreightFatePitchProps) {
  const t = getTranslator(locale, "freight-fate");
  const paper = paperLink ? linkTo(locale, paperLink.href, t("links.paper", { paper: PAPER_NAME })) : null;
  return (
    <>
      <Section title={t("driving.title")}>
        <p>{t("driving.body")}</p>
        <p>{t("driving.assists")}</p>
      </Section>

      <Section title={t("career.title")}>
        <p>{t("career.body")}</p>
      </Section>

      <Section title={t("radio.title")}>
        <p>{t("career.radio")}</p>
      </Section>

      <Section title={t("community.title")}>
        <ul>
          {paper ? <li><a href={paper.href}>{paper.label}</a></li> : null}
          {project.links.map((link) => {
            const label = link.key ? t(link.key as Parameters<typeof t>[0]) : link.label;
            const target = linkTo(locale, link.href, label);
            return (
              <li key={link.href}>
                <a href={target.href}>{target.label}</a>
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}
