import { LOCALES, isTranslatedLocale, type Locale } from "@/lib/i18n/locales";

/**
 * English addresses of the pages that exist in every language. The language
 * list, the `hreflang` alternates and `localeHref` all read this list, so a
 * page joins the translated site by adding its `app/[lang]/` route, its
 * message files, and its address here.
 *
 * A segment in brackets, such as `[driverId]`, stands for any one segment,
 * so one entry covers every driver's profile.
 */
export const TRANSLATED_PAGES = [
  "/",
  "/freight-fate",
  "/freight-fate/downloads",
  "/freight-fate/drivers",
  "/freight-fate/drivers/[driverId]",
  "/freight-fate/drivers/[driverId]/achievements",
  "/freight-fate/drivers/[driverId]/places",
  "/freight-fate/drivers/[driverId]/road-journal",
  "/freight-fate/updates",
  "/activate",
  "/freight-fate/online/setup",
  "/freight-fate/online/privacy",
  "/freight-fate/online/rules",
  "/games/connect",
  "/account/delete",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/freight-fate/carriers",
  "/freight-fate/carriers/[carrierKey]",
  "/freight-fate/suggest-a-station",
  "/games",
  "/freight-fate-dispatch",
  "/freight-fate-dispatch/downloads",
  "/saltwake",
  "/saltwake/downloads",
  "/wickets",
  "/wickets/downloads",
  "/wickets/leaderboards",
  "/wickets/players/[player]",
  "/channel-3000",
  "/channel-3000/after-hours",
  "/channel-3000/grimatonics",
  "/contact",
  "/report/[code]",
  "/about",
  "/projects",
  "/game-mods",
  "/eurofly-enhanced-mod",
  "/playlists",
  "/whats-new",
  "/accessiweather",
  "/accessiweather/downloads",
  "/portkeydrop",
  "/portkeydrop/downloads",
  "/station-scout",
  "/station-scout/downloads",
  "/accessiclock",
  "/accessiclock/downloads",
  "/accessisky",
  "/accessisky/downloads",
  "/spectra",
  "/spectra/downloads",
] as const;

/** An English address that exists in every language. */
export type TranslatedPage = string & { readonly translatedPage: unique symbol };

/** Whether `path` is the address `pattern` names; `[x]` matches one segment. */
export function matchesPagePattern(pattern: string, path: string) {
  if (!pattern.includes("[")) return pattern === path;
  const want = pattern.split("/");
  const have = path.split("/");
  return want.length === have.length
    && want.every((segment, index) => (segment.startsWith("[") && segment.endsWith("]")
      ? have[index].length > 0
      : segment === have[index]));
}

export function isTranslatedPage(path: string): path is TranslatedPage {
  return TRANSLATED_PAGES.some((pattern) => matchesPagePattern(pattern, path));
}

function prefixed(locale: Locale, path: string) {
  if (locale === "en") return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** The address of a translated page in one language. */
export function localizedPath(locale: Locale, path: TranslatedPage): string {
  return prefixed(locale, path);
}

export type LocalizedHref = {
  href: string;
  /** True when a translated page links to a page that exists only in English. */
  english: boolean;
};

/**
 * Where a link on a page in `locale` should go. A site address that exists in
 * that language gets its prefix; anything else (an English-only page, another
 * site) keeps its address. `english` says the target is an English-only site
 * page, so the link can carry `hreflang="en"` and say so.
 */
export function localeHref(locale: Locale, href: string): LocalizedHref {
  if (locale === "en" || !href.startsWith("/") || href.startsWith("//")) {
    return { href, english: false };
  }
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  if (isTranslatedPage(path)) {
    return { href: prefixed(locale, path) + rest, english: false };
  }
  return { href, english: true };
}

/** Splits a request path into its language and its English address. */
export function stripLocale(pathname: string): { locale: Locale; path: string } {
  const match = /^\/([a-z]{2}(?:-[a-z]{2})?)(\/.*)?$/.exec(pathname);
  if (match && isTranslatedLocale(match[1])) {
    return { locale: match[1], path: match[2] || "/" };
  }
  return { locale: "en", path: pathname || "/" };
}

/**
 * `alternates` for a translated page's metadata, the same for every language
 * of it: all twelve versions, with English as the default.
 */
export function languageAlternates(path: (typeof TRANSLATED_PAGES)[number] | TranslatedPage) {
  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    languages[locale.lang] = prefixed(locale.id, path);
  }
  languages["x-default"] = path;
  return { languages };
}
