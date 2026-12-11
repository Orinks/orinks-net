import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { freightFateDispatch as project } from "@/lib/site";

const bold = (text: ReactNode) => <strong>{text}</strong>;

/** Freight Fate: Dispatch's page, in any language. The game itself is English. */
export function DispatchPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "dispatch");
  const translated = locale !== "en";
  const downloads = linkTo(locale, project.downloadsHref!, t("download"));
  const freightFate = linkTo(locale, "/freight-fate", "Freight Fate");
  return (
    <>
      <PageHeader title={project.title} />
      <Section>
        <p>{t("intro.1")}</p>
        <p>{t("intro.2")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={downloads.href}>{downloads.label}</ButtonLink>
        </div>
        <p className="mt-3">{t("platforms")}</p>
        {translated ? <p>{t("inEnglish")}</p> : null}
      </Section>
      <Section title={t("cover.title")}>
        <p>{t("cover.body")}</p>
        <ul>
          <li>{t.rich("cover.commitments", { b: bold })}</li>
          <li>{t.rich("cover.spot", { b: bold })}</li>
        </ul>
      </Section>
      <Section title={t("drivers.title")}>
        <p>{t("drivers.body")}</p>
      </Section>
      <Section title={t("legal.title")}>
        <p>{t("legal.body")}</p>
      </Section>
      <Section title={t("phone.title")}>
        <p>{t("phone.body")}</p>
      </Section>
      <Section title={t("money.title")}>
        <p>{t("money.body")}</p>
        <ul>
          <li>{t("money.factor")}</li>
          <li>{t("money.hold")}</li>
        </ul>
      </Section>
      <Section title={t("grow.title")}>
        <p>{t("grow.body")}</p>
        <p>
          {t.rich("grow.crew", {
            b: bold,
            ff: () => <a href={freightFate.href}>{freightFate.label}</a>,
          })}
        </p>
      </Section>
      <Section title={t("links.title")}>
        <ul>
          {project.links
            .filter((link) => link.href.startsWith("https://"))
            .map((link) => {
              const target = linkTo(locale, link.href, link.key ? t(link.key as "links.github") : link.label);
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

/** Its downloads page. */
export function DispatchDownloadsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "dispatch");
  return (
    <>
      <PageHeader title={t("downloads.title")} />
      <Section>
        <p>{t("downloads.unzip")}</p>
        {locale !== "en" ? <p>{t("inEnglish")}</p> : null}
      </Section>
      <ReleaseDownloads
        locale={locale}
        productName="Freight Fate: Dispatch"
        repo="freight-fate-dispatch"
        prerelease="beta"
        buildNotifications={false}
        heading={false}
      />
    </>
  );
}
