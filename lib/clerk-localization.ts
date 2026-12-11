import type { ClerkProvider } from "@clerk/nextjs";
import { deDE } from "@clerk/localizations/de-DE";
import { esMX } from "@clerk/localizations/es-MX";
import { frFR } from "@clerk/localizations/fr-FR";
import { itIT } from "@clerk/localizations/it-IT";
import { jaJP } from "@clerk/localizations/ja-JP";
import { plPL } from "@clerk/localizations/pl-PL";
import { ptBR } from "@clerk/localizations/pt-BR";
import { ruRU } from "@clerk/localizations/ru-RU";
import { trTR } from "@clerk/localizations/tr-TR";
import { viVN } from "@clerk/localizations/vi-VN";
import { zhCN } from "@clerk/localizations/zh-CN";
import type { ComponentProps } from "react";
import type { Locale, TranslatedLocale } from "@/lib/i18n/locales";
import { getMessages } from "@/lib/i18n/messages";

type Localization = NonNullable<ComponentProps<typeof ClerkProvider>["localization"]>;

// Clerk's own translation of its forms, for each translated language.
const CLERK_BASE: Record<TranslatedLocale, Localization> = {
  es: esMX,
  fr: frFR,
  de: deDE,
  "pt-br": ptBR,
  it: itIT,
  ru: ruRU,
  pl: plPL,
  "zh-cn": zhCN,
  ja: jaJP,
  tr: trTR,
  vi: viVN,
};

// Parts of Clerk's text for features this site does not use. The provider
// passes its localization to the browser on every page, so they are left out.
const UNUSED = /^(organization|createOrganization|taskChooseOrganization|configureSSO|billing|waitlist|web3|apiKeys|impersonationFab)/;

function withoutUnused(localization: Localization): Localization {
  return Object.fromEntries(Object.entries(localization).filter(([key]) => !UNUSED.test(key))) as Localization;
}

/**
 * Plainer wording for the Clerk account forms, in the page's language, over
 * Clerk's own translation. Clerk's own English says a password "has been
 * found as part of a breach", which players read as a bug on our side; these
 * say what happened and what to do next.
 */
export function clerkLocalizationFor(locale: Locale): Localization {
  const text = getMessages(locale, "clerk");
  const base: Localization = locale === "en" ? {} : withoutUnused(CLERK_BASE[locale]);
  return {
    ...base,
    signUp: {
      ...base.signUp,
      continue: {
        ...base.signUp?.continue,
        title: text["signUp.continue.title"],
        subtitle: text["signUp.continue.subtitle"],
      },
    },
    unstable__errors: {
      ...base.unstable__errors,
      form_password_pwned: text["errors.passwordPwned"],
      form_password_pwned__sign_in: text["errors.passwordPwnedSignIn"],
      form_identifier_exists__username: text["errors.usernameExists"],
    },
  };
}

/** The English wording, for the English pages. */
export const clerkLocalization: Localization = clerkLocalizationFor("en");
