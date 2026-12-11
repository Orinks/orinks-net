import { PageHeader } from "@/components/PageHeader";
import { ProjectLanding } from "@/components/ProjectLanding";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { localizeProject } from "@/lib/project-pages";
import { saltwake as project } from "@/lib/site";

/** Saltwake's page, in any language. The game itself is English. */
export function SaltwakePage({ locale = "en" }: { locale?: Locale }) {
  return <ProjectLanding locale={locale} project={localizeProject(locale, project, "saltwake")} />;
}

/** Its downloads page. */
export function SaltwakeDownloadsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "saltwake");
  const labels = getTranslator(locale, "projects");
  const back = linkTo(locale, "/saltwake", labels("downloadsPage.back", { project: project.title }));
  return (
    <>
      <PageHeader title={labels("downloadsPage.title", { project: project.title })} intro={t("downloads.intro")} />
      <Section>
        <p>{t("downloads.body")}</p>
        <p>{t.rich("downloads.linux", { b: (text) => <strong>{text}</strong> })}</p>
        {locale !== "en" ? <p>{labels("landing.englishOnly", { project: project.title })}</p> : null}
        <p>
          <a href={back.href}>{back.label}</a>
        </p>
      </Section>
      <ReleaseDownloads locale={locale} productName="Saltwake" repo="saltwake" />
    </>
  );
}
