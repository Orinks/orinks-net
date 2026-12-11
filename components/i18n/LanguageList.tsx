"use client";

import { usePathname } from "next/navigation";
import { useClientT } from "@/components/i18n/ClientMessages";
import { LOCALES, localeInfo } from "@/lib/i18n/locales";
import { isTranslatedPage, localizedPath, stripLocale } from "@/lib/i18n/pages";
import { useReturnPath } from "@/lib/use-return-path";

/**
 * Links to this page in every language, each named in its own language and
 * marked with its `lang`, so a screen reader switches voice for the name. It
 * is a disclosure, like the header's other menus, so its twelve links are
 * not twelve Tab stops before the content. It shows only on pages that exist
 * in all twelve languages, so every link lands on the same page. There is
 * no redirect by browser language: the reader picks.
 */
export function LanguageList() {
  const t = useClientT();
  const { locale, path } = stripLocale(usePathname() ?? "/");
  // The query goes along, so /activate?code= keeps its code and a sign-in
  // page keeps the page it returns to. Empty until hydration.
  const returnPath = useReturnPath();
  const query = returnPath.includes("?") ? returnPath.slice(returnPath.indexOf("?")) : "";
  if (!isTranslatedPage(path)) return null;

  return (
    <nav aria-label={t("languages.label")}>
      <details className="group rounded-md">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600 [&::-webkit-details-marker]:hidden">
          <span>{t("languages.summary", { language: localeInfo(locale).name })}</span>
          <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">
            ▼
          </span>
        </summary>
        <ul className="mt-2 flex min-w-52 flex-col rounded-md border border-line bg-white p-2 shadow-sm" role="list">
          {LOCALES.map((entry) => (
            <li className="list-none" key={entry.id}>
              <a
                aria-current={entry.id === locale ? "page" : undefined}
                className="inline-flex min-h-10 w-full items-center rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600 aria-[current=page]:text-action aria-[current=page]:underline"
                href={localizedPath(entry.id, path) + query}
                lang={entry.lang}
              >
                {entry.name}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
