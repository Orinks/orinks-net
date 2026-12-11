import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import type { ProjectPage } from "@/lib/site";

type UnavailableDownloadsProps = {
  /** Already in the page's language: see localizeProject. */
  project: ProjectPage;
  locale?: Locale;
};

export function UnavailableDownloads({ project, locale = "en" }: UnavailableDownloadsProps) {
  const t = getTranslator(locale, "projects");
  const back = linkTo(locale, project.href, t("downloadsPage.back", { project: project.title }));
  return (
    <>
      <PageHeader title={t("downloadsPage.title", { project: project.title })} intro={project.status} />
      <Section>
        <p>{t("downloadsPage.unavailable", { project: project.title })}</p>
        <p>
          <a href={back.href}>{back.label}</a>
        </p>
      </Section>
    </>
  );
}
