import Link from "next/link";
import type { ReactNode } from "react";
import { FreightFateOnlineProviders } from "@/app/(en)/freight-fate/online/providers";
import { FreightFateSetupClient } from "@/app/(en)/freight-fate/online/setup/setup-client";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { PageText } from "@/components/i18n/PageText";
import { PAPER_ANNOUNCED } from "@/lib/freight-fate-paper-launch";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";

const textLink = "font-semibold text-action underline hover:no-underline";

/** Freight Fate's online setup page, in any language. */
export function FreightFateSetupPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "online");
  return (
    <div className="space-y-8">
      <PageHeader title={t("meta.setupTitle")} intro={t("setup.intro")} />

      <PageText locale={locale} namespaces={["online"]}>
        <FreightFateOnlineProviders>
          <FreightFateSetupClient />
        </FreightFateOnlineProviders>
      </PageText>
    </div>
  );
}

/**
 * On a translated copy of the terms, the line that says the English one
 * applies, with a link to it. Not on the English page.
 */
function GoverningLine({ locale, path }: { locale: Locale; path: string }) {
  if (locale === "en") return null;
  const t = getTranslator(locale, "online-terms");
  return (
    <p className="max-w-3xl text-slate-700">
      {t.rich("governing", {
        english: (chunks) => (
          <a className={textLink} href={path} hrefLang="en">
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}

/**
 * The Profile sharing paragraphs. Until the driver newspaper is announced
 * (lib/freight-fate-paper-launch.ts) they are the wording from before it.
 */
export function ProfileSharing({ announced, locale = "en" }: { announced: boolean; locale?: Locale }) {
  const t = getTranslator(locale, "online-terms");
  if (!announced) {
    return (
      <>
        <p>{t("privacy.sharingBefore1")}</p>
        <p>{t("privacy.sharing2")}</p>
        <p>{t("privacy.sharingBefore3")}</p>
      </>
    );
  }
  return (
    <>
      <p>{t("privacy.sharing1")}</p>
      <p>{t("privacy.sharing2")}</p>
      <p>{t("privacy.sharing3")}</p>
    </>
  );
}

/** What Freight Fate's online features publish and keep, in any language. */
export function FreightFatePrivacyPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "online-terms");
  const setup = localeHref(locale, "/freight-fate/online/setup").href;
  return (
    <div className="space-y-8">
      <PageHeader title={t("privacy.title")} />
      <GoverningLine locale={locale} path="/freight-fate/online/privacy" />
      <Section title={t("privacy.sharingTitle")}>
        <ProfileSharing announced={PAPER_ANNOUNCED} locale={locale} />
      </Section>
      <Section title={t("privacy.backupTitle")}>
        <p>{t("privacy.backup1")}</p>
        <p>{t("privacy.backup2")}</p>
      </Section>
      <Section title={t("privacy.deleteTitle")}>
        <p>{t("privacy.delete1")}</p>
      </Section>
      <Section>
        <p>
          <Link className={textLink} href="/freight-fate/privacy" hrefLang="en">
            Freight Fate privacy policy
          </Link>
        </p>
      </Section>
      <Section>
        <p>{t.rich("privacy.back", { setup: (chunks) => <Link href={setup}>{chunks}</Link> })}</p>
      </Section>
    </div>
  );
}

/** Freight Fate's driver naming rules, in any language. */
export function FreightFateRulesPage({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "online-terms");
  const contact = localeHref(locale, "/contact");
  const contactLabel = (chunks: ReactNode) =>
    contact.english ? getTranslator(locale, "common")("inEnglish", { label: String(chunks) }) : chunks;
  return (
    <div className="space-y-8">
      <PageHeader title={t("rules.title")} />
      <GoverningLine locale={locale} path="/freight-fate/online/rules" />

      <Section title={t("rules.namingTitle")}>
        <ul>
          <li>{t("rules.rule1")}</li>
          <li>{t("rules.rule2")}</li>
          <li>{t("rules.rule3")}</li>
          <li>{t("rules.rule4")}</li>
          <li>{t("rules.rule5")}</li>
          <li>{t("rules.rule6")}</li>
        </ul>
        <p>{t("rules.meaning")}</p>
      </Section>

      <Section title={t("rules.breakTitle")}>
        <p>{t("rules.break1")}</p>
        <p>
          {t.rich("rules.report", {
            contact: (chunks) => (
              <a className={textLink} href={contact.href}>
                {contactLabel(chunks)}
              </a>
            ),
          })}
        </p>
      </Section>
    </div>
  );
}
