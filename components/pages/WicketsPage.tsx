import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** A game's name inside a translated sentence: it stays English. */
export function englishName(locale: Locale) {
  return function EnglishName(text: ReactNode) {
    return locale === "en" ? text : <span lang="en">{text}</span>;
  };
}

/** Wicket's page, in any language. The games themselves are English. */
export function WicketsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "wickets");
  const downloads = linkTo(locale, "/wickets/downloads", t("download"));
  const boards = linkTo(locale, "/wickets/leaderboards", t("leaderboards"));
  const connect = linkTo(locale, "/games/connect", getTranslator(locale, "connect")("title"));
  const releases = linkTo(locale, "https://github.com/orinks-games/wickets/releases", t("releases"));
  return (
    <>
      <PageHeader title="Wicket's" intro={t("intro")} />
      <Section>
        <p>{t.rich("games", { g: englishName(locale) })}</p>
        <p>{t.rich("story", { g: englishName(locale) })}</p>
        <p>{t("challenges")}</p>
        <p>{t("free")}</p>
        {locale !== "en" ? <p>{t("inEnglish")}</p> : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={downloads.href}>{downloads.label}</ButtonLink>
          <ButtonLink href={boards.href}>{boards.label}</ButtonLink>
          <ButtonLink href={connect.href}>{connect.label}</ButtonLink>
        </div>
        <div className="mt-4">
          <a href={releases.href}>{releases.label}</a>
        </div>
        <p className="mt-6">{t("credits")}</p>
      </Section>
    </>
  );
}

const bold = (text: ReactNode) => <strong>{text}</strong>;
const code = (text: ReactNode) => <code>{text}</code>;

/** Its downloads page. */
export function WicketsDownloadsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "wickets");
  const about = linkTo(locale, "/wickets", t("about"));
  return (
    <>
      <PageHeader title={t("downloads.title")} intro={t("downloads.intro")} />
      <Section>
        <p>{t("downloads.unpack")}</p>
        <ul>
          <li>{t.rich("downloads.windows", { b: bold })}</li>
          <li>{t.rich("downloads.mac", { b: bold })}</li>
          <li>{t.rich("downloads.linux", { b: bold })}</li>
        </ul>
        {locale !== "en" ? <p>{t("inEnglish")}</p> : null}
      </Section>
      <Section title={t("downloads.updating")}>
        <p>{t.rich("downloads.saves", { code })}</p>
        <p>{t.rich("downloads.macSaves", { code })}</p>
        <p>
          <a href={about.href}>{about.label}</a>
        </p>
      </Section>
      <ReleaseDownloads locale={locale} productName="Wicket's" repo="wickets" />
    </>
  );
}
