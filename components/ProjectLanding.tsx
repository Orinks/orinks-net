import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import type { ProjectPage } from "@/lib/site";

type ProjectLandingProps = {
  /** Already in the page's language: see localizeProject. */
  project: ProjectPage;
  locale?: Locale;
  /**
   * On a translated page, one line beside the downloads says the program
   * itself is in English. Off for a project with nothing to download yet.
   */
  englishOnly?: boolean;
};

export function ProjectLanding({ project, locale = "en", englishOnly = true }: ProjectLandingProps) {
  const t = getTranslator(locale, "projects");
  const downloads = project.downloadsHref ? linkTo(locale, project.downloadsHref, t("landing.downloads")) : null;
  const web = project.href === "/saltwake" ? linkTo(locale, "/saltwake/web", "Saltwake on Spawn") : null;
  const manual = project.manualHref ? linkTo(locale, project.manualHref, t("landing.manual")) : null;

  return (
    <>
      <PageHeader title={project.title} intro={project.tagline} />
      <Section>
        <p>{project.summary}</p>
        {project.audience ? <p>{project.audience}</p> : null}
        {project.maintainerNote ? <p>{project.maintainerNote}</p> : null}
        {locale !== "en" && englishOnly ? <p>{t("landing.englishOnly", { project: project.title })}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {downloads ? <ButtonLink href={downloads.href}>{downloads.label}</ButtonLink> : null}
          {web && <ButtonLink href={web.href} variant="secondary">{web.label}</ButtonLink>}
          {manual ? (
            <ButtonLink href={manual.href} variant="secondary">
              {manual.label}
            </ButtonLink>
          ) : null}
        </div>
      </Section>

      {project.features ? (
        <Section title={t("landing.highlights")}>
          <ul>
            {project.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {project.status ? (
        <Section title={t("landing.status")}>
          <p>{project.status}</p>
        </Section>
      ) : null}

      <Section title={t("landing.links")}>
        <ul>
          {project.links.map((link) => {
            const target = linkTo(locale, link.href, link.label);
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
