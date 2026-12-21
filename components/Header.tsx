import Link from "next/link";
import Image from "next/image";
import { AccountNav } from "@/components/AccountNav";
import { LanguageList } from "@/components/i18n/LanguageList";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { worldTour, worldTourRelease } from "@/lib/santas-world-tour-release";
import { gameModNav, gamesNav, navItems, projectNav, site } from "@/lib/site";

const disclosureNav = {
  "/game-mods": {
    overviewKey: "nav.gameModsOverview",
    links: gameModNav,
  },
  "/games": {
    overviewKey: "nav.gamesOverview",
    links: worldTourRelease ? [...gamesNav, { href: worldTour.href, label: worldTour.title }] : gamesNav,
  },
  "/projects": {
    overviewKey: "nav.projectsOverview",
    links: projectNav,
  },
} as const;

/**
 * The site header, in the page's language. On a translated page a nav link
 * whose target is not translated yet goes to the English page and says so
 * (see linkTo). Project and game names are names, so they stay as they are.
 */
export function Header({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "common");
  const home = linkTo(locale, "/", site.name);

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* First in the header, before the site name and the navigation
            (owner rule, 2026-12-11): a visitor who does not read this
            page's language reaches the list without sitting through a menu
            in the wrong voice. Empty on a page with no translations. */}
        <div className="flex justify-end empty:hidden">
          <LanguageList />
        </div>
        <div className="flex items-center gap-4">
          <Image
            alt="Joshua Tubbs"
            className="h-14 w-14 rounded-md border border-line bg-slate-100 object-cover"
            height="56"
            src="https://github.com/Orinks.png"
            width="56"
          />
          <div>
            <Link className="inline-flex min-h-6 items-center text-xl font-bold text-ink hover:text-action" href={home.href}>
              {site.name}
            </Link>
            <p className="text-sm leading-6 text-slate-700">{t("site.description")}</p>
          </div>
        </div>
        <nav aria-label={t("nav.label")} className="flex flex-wrap items-start gap-2">
          {navItems.map((item) => {
            const disclosure = disclosureNav[item.href as keyof typeof disclosureNav];
            const top = linkTo(locale, item.href, t(item.key));

            return disclosure ? (
              <details className="group rounded-md" key={item.href}>
                <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600 [&::-webkit-details-marker]:hidden">
                  <span>{t(item.key)}</span>
                  <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">
                    ▼
                  </span>
                </summary>
                <div className="mt-2 flex min-w-52 flex-col rounded-md border border-line bg-white p-2 shadow-sm">
                  <NavLink
                    className="inline-flex min-h-10 items-center rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600"
                    link={linkTo(locale, item.href, t(disclosure.overviewKey))}
                  />
                  {disclosure.links.map((link) => (
                    <NavLink
                      className="inline-flex min-h-10 items-center rounded-md px-3 py-2 text-sm font-semibold text-action hover:bg-sky-50 hover:text-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600"
                      key={link.href}
                      link={linkTo(locale, link.href, link.label)}
                    />
                  ))}
                </div>
              </details>
            ) : (
              <NavLink
                className="inline-flex min-h-10 items-center rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600"
                key={item.href}
                link={top}
              />
            );
          })}
          <AccountNav />
        </nav>
      </div>
    </header>
  );
}

function NavLink({ className, link }: { className: string; link: ReturnType<typeof linkTo> }) {
  return (
    <Link className={className} href={link.href}>
      {link.label}
    </Link>
  );
}
