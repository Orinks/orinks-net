/**
 * The site's languages: English plus the eleven the game speaks.
 *
 * `id` is the address prefix (`/es/freight-fate`) and the folder name under
 * `messages/`. `lang` is the BCP 47 tag for `<html lang>`, `hreflang` and
 * `Intl`. `name` is the language's own name, which the language list shows.
 * `po` is the game's translation file, for finding its glossary.
 */
export const LOCALES = [
  { id: "en", lang: "en", name: "English", po: null },
  { id: "es", lang: "es", name: "Español", po: "es" },
  { id: "fr", lang: "fr", name: "Français", po: "fr" },
  { id: "de", lang: "de", name: "Deutsch", po: "de" },
  { id: "pt-br", lang: "pt-BR", name: "Português (Brasil)", po: "pt_BR" },
  { id: "it", lang: "it", name: "Italiano", po: "it" },
  { id: "ru", lang: "ru", name: "Русский", po: "ru" },
  { id: "pl", lang: "pl", name: "Polski", po: "pl" },
  { id: "zh-cn", lang: "zh-CN", name: "简体中文", po: "zh_CN" },
  { id: "ja", lang: "ja", name: "日本語", po: "ja" },
  { id: "tr", lang: "tr", name: "Türkçe", po: "tr" },
  { id: "vi", lang: "vi", name: "Tiếng Việt", po: "vi" },
] as const;

export type Locale = (typeof LOCALES)[number]["id"];
export type TranslatedLocale = Exclude<Locale, "en">;
export type LocaleInfo = (typeof LOCALES)[number];

export const DEFAULT_LOCALE = "en" satisfies Locale;

export const TRANSLATED_LOCALES = LOCALES.filter((locale) => locale.id !== "en").map(
  (locale) => locale.id as TranslatedLocale,
);

export function isLocale(value: string): value is Locale {
  return LOCALES.some((locale) => locale.id === value);
}

export function isTranslatedLocale(value: string): value is TranslatedLocale {
  return value !== "en" && isLocale(value);
}

export function localeInfo(locale: Locale): LocaleInfo {
  return LOCALES.find((entry) => entry.id === locale) ?? LOCALES[0];
}

/** The BCP 47 tag for `<html lang>`, `hreflang` and `Intl`. */
export function langTag(locale: Locale): string {
  return localeInfo(locale).lang;
}
