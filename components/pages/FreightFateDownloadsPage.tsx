import { PageHeader } from "@/components/PageHeader";
import { ReleaseDownloads } from "@/components/ReleaseDownloads";
import { Section } from "@/components/Section";
import { stableManual } from "@/lib/freight-fate-manual";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** Freight Fate's downloads page, in any language. */
export function FreightFateDownloadsPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "downloads");
  const game = getTranslator(locale, "freight-fate");
  const manual = linkTo(locale, "/freight-fate/user-manual", game("manual"));
  const stable = linkTo(locale, stableManual, game("stableManual"));

  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <Section>
        <p>{t("platforms")}</p>
        <ul>
          <li><a href={manual.href}>{manual.label}</a></li>
          <li><a href={stable.href}>{stable.label}</a></li>
        </ul>
      </Section>
      <ReleaseDownloads
        locale={locale}
        productName="Freight Fate"
        repo="Freight-Fate"
      />
      <Section title={t("soundtrack.title")}>
        <p>{t("soundtrack.body")}</p>
        <p>
          <a href="https://crisp-crystal-9a9y.here.now/Freight-Fate-Soundtrack.zip">{t("soundtrack.link")}</a>
        </p>
      </Section>
      <Section title={t("jaws.title")}>
        <p>{t("jaws.body")}</p>
        <p>
          <a href="/downloads/FreightFate.jkm" download>
            {t("jaws.link")}
          </a>
        </p>
        <p>{t("jaws.install")}</p>
        <ol>
          <li>{t("jaws.step1")}</li>
          <li>{t("jaws.step2")}</li>
          <li>
            {/* JAWS names these menu items in English, so translated pages mark them. */}
            {locale === "en"
              ? t("jaws.step3").replace(/<\/?name>/g, "")
              : t.rich("jaws.step3", { name: (inner) => <span lang="en">{inner}</span> })}
          </li>
          <li>{t("jaws.step4")}</li>
          <li>{t("jaws.step5")}</li>
        </ol>
      </Section>
    </>
  );
}
