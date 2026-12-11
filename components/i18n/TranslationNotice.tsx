"use client";

import { usePathname } from "next/navigation";
import { useClientT } from "@/components/i18n/ClientMessages";
import { formatRich } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

// The live site's address, as in lib/site.ts (not imported, to keep that
// module's text out of the browser bundle).
const SITE_URL = "https://orinks.net";

// The game's translation correction form names languages by these options.
// Turkish and Vietnamese are not on it yet, so they pick "Another language".
const FORM_LANGUAGE: Partial<Record<Locale, string>> = {
  es: "Spanish",
  fr: "French",
  de: "German",
  "pt-br": "Brazilian Portuguese",
  it: "Italian",
  ru: "Russian",
  pl: "Polish",
  "zh-cn": "Simplified Chinese",
  ja: "Japanese",
};

/** The form for a wrong line, with the language and this page's address filled in. */
export function translationReportUrl(locale: Locale, pathname: string): string {
  const params = new URLSearchParams({
    template: "translation.yml",
    language: FORM_LANGUAGE[locale] ?? "Another language",
    // A problem report's code opens its draft, so it stays out of a public issue.
    where: `${SITE_URL}${pathname.replace(/\/report\/[0-9a-f]{40}$/, "/report")}`,
  });
  return `https://github.com/orinks-games/freight-fate/issues/new?${params.toString()}`;
}

/** One line on every translated page: the translation is AI's, and where to report a wrong line. */
export function TranslationNotice() {
  const t = useClientT();
  const pathname = usePathname() ?? "/";
  if (t.locale === "en") return null;

  return (
    <p className="mb-3 text-sm text-slate-700">
      {formatRich(
        t("aiNotice.text"),
        {
          report: (chunks) => (
            <a className="font-semibold text-action underline hover:text-action-dark" href={translationReportUrl(t.locale, pathname)}>
              {chunks}
            </a>
          ),
        },
        undefined,
        t.lang,
      )}
    </p>
  );
}
