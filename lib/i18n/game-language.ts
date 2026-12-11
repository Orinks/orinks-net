import { LOCALES, type Locale } from "@/lib/i18n/locales";
import { localeHref } from "@/lib/i18n/pages";

/**
 * The site language for a game language code, the name of the game's
 * translation file without `.po` (`pl`, `pt_BR`, `zh_CN`). The game sends it
 * when it asks the site for a page address to open.
 *
 * Anything else gives English: an older build sends nothing, and a language
 * the site does not have yet must never cost the player the page.
 */
export function localeFromGameLanguage(value: unknown): Locale {
  if (typeof value !== "string") return "en";
  return LOCALES.find((locale) => locale.po === value)?.id ?? "en";
}

/**
 * The address of a site page in the game's language: `/activate` becomes
 * `/pl/activate` for `pl`. A page that exists only in English keeps its
 * English address.
 */
export function gamePagePath(language: unknown, path: string): string {
  return localeHref(localeFromGameLanguage(language), path).href;
}
