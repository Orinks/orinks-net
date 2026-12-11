import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ButtonLink";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { socialLinks } from "@/lib/site";

// About, Game Mods and the Eurofly mod page, in any language.

type PageProps = { locale?: Locale };

export function AboutPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "site-pages");
  return (
    <>
      <PageHeader title={t("about.title")} />
      <Section>
        <p>
          {t.rich("about.who", {
            youtube: (chunks) => <a href="https://youtube.com/orinks">{chunks}</a>,
            twitch: (chunks) => <a href="https://twitch.tv/orinks1">{chunks}</a>,
            stories: (chunks) => <a href="https://storiesonline.net/a/orinks">{chunks}</a>,
          })}
        </p>
        <p>{t("about.platforms")}</p>
        <ul>
          {socialLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

export function GameModsPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "site-pages");
  const eurofly = linkTo(locale, "/eurofly-enhanced-mod", "Eurofly Enhanced Mod");
  return (
    <>
      <PageHeader title={t("gameMods.title")} intro={t("gameMods.intro")} />
      <Section>
        <h2>
          <Link href={eurofly.href}>{eurofly.label}</Link>
        </h2>
        <p>{t("gameMods.eurofly")}</p>
      </Section>
    </>
  );
}

export function EuroflyPage({ locale = "en" }: PageProps) {
  const t = getTranslator(locale, "site-pages");
  return (
    <>
      <PageHeader title="Eurofly Enhanced Mod" />
      <Section>
        <p>
          {t.rich("eurofly.intro", {
            eurofly: (chunks: ReactNode) => <a href="https://www.eurofly.stefankiss.sk">{chunks}</a>,
          })}
        </p>
        <h2>{t("eurofly.highlights")}</h2>
        <ul>
          <li>{t("eurofly.feature.1")}</li>
          <li>{t("eurofly.feature.2")}</li>
          <li>{t("eurofly.feature.3")}</li>
          <li>{t("eurofly.feature.4")}</li>
        </ul>
        <h2>{t("eurofly.changelog")}</h2>
        <p>{t("eurofly.changelogBody")}</p>
        <h2>{t("eurofly.download")}</h2>
        <p>
          <ButtonLink href="/downloads/Eurofly-Enhanced-1.4.zip">{t("eurofly.downloadLink")}</ButtonLink>
        </p>
      </Section>
    </>
  );
}
