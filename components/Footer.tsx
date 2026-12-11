import { HomeStatusPanel } from "@/components/HomeStatusPanel";
import { TranslationNotice } from "@/components/i18n/TranslationNotice";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";
import { socialLinks } from "@/lib/site";

export function Footer({ locale = "en" }: { locale?: Locale }) {
  const t = getTranslator(locale, "common");

  return (
    <footer aria-labelledby="site-footer-heading" className="border-t border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <h2 className="sr-only" id="site-footer-heading">
          {t("footer.heading")}
        </h2>
        <nav aria-label={t("footer.social")} className="mb-5 flex flex-wrap gap-3">
          {socialLinks.map((link) => (
            <a
              className="inline-flex min-h-6 items-center font-semibold text-action hover:text-action-dark"
              href={link.href}
              key={link.href}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <HomeStatusPanel variant="footer" />
        <TranslationNotice />
        <p className="text-sm text-slate-700">{t("footer.copyright")}</p>
      </div>
    </footer>
  );
}
