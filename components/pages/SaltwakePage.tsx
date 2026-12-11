import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { saltwake as project } from "@/lib/site";

const FEATURES = ["features.1", "features.2", "features.3", "features.4", "features.5", "features.6"] as const;

/** Saltwake's page, in any language. The same layout as ProjectLanding; the
 * game itself is English. */
export function SaltwakePage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "saltwake");
  const downloads = linkTo(locale, project.downloadsHref!, t("downloadsButton"));
  return (
    <>
      <PageHeader title={project.title} intro={t("tagline")} />
      <Section>
        <p>{t("summary")}</p>
        {locale !== "en" ? <p>{t("inEnglish")}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={downloads.href}>{downloads.label}</ButtonLink>
        </div>
      </Section>

      <Section title={t("highlights")}>
        <ul>
          {FEATURES.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </Section>

      <Section title={t("statusTitle")}>
        <p>{t("status")}</p>
      </Section>

      <Section title={t("links.title")}>
        <ul>
          {project.links.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.key ? t(link.key as "links.github") : link.label}</a>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/** Its downloads page. */
export function SaltwakeDownloadsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "saltwake");
  const back = linkTo(locale, "/saltwake", t("downloads.back"));
  return (
    <>
      <PageHeader title={t("downloads.title")} intro={t("downloads.intro")} />
      <Section>
        <p>{t("downloads.body")}</p>
        <p>{t.rich("downloads.linux", { b: (text) => <strong>{text}</strong> })}</p>
        {locale !== "en" ? <p>{t("inEnglish")}</p> : null}
        <p>
          <a href={back.href}>{back.label}</a>
        </p>
      </Section>
      <ReleaseDownloads locale={locale} productName="Saltwake" repo="saltwake" />
    </>
  );
}
