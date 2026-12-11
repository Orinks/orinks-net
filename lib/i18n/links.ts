import { getTranslator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";
import type { Locale } from "@/lib/i18n/locales";

export type LocalizedLinkProps = {
  href: string;
  label: string;
  /** True when the link leaves a translated page for an English one. */
  english: boolean;
};

// Other sites that are only in English, so a link to one says so the same
// way: GitHub's pages, issues and releases.
const ENGLISH_SITES = /^https:\/\/github\.com\//;

/**
 * A link from a page in `locale`: the address in that language when the
 * target has one, otherwise the English address with a label that says, in
 * the page's language, that the page is in English: "Acerca de (en inglés)".
 * Every such link on the site is built here, so the words match everywhere
 * (WCAG 3.2.4). No `hreflang` on the anchor: the accessibility consult found
 * that screen readers ignore it, and the visible words carry the warning.
 */
export function linkTo(locale: Locale, href: string, label: string): LocalizedLinkProps {
  const target = localeHref(locale, href);
  const englishSite = locale !== "en" && ENGLISH_SITES.test(href);
  if (!target.english && !englishSite) return { href: target.href, label, english: false };
  const t = getTranslator(locale, "common");
  return { href: target.href, label: t("inEnglish", { label }), english: true };
}
