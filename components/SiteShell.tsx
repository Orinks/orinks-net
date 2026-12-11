import { ClerkProvider } from "@clerk/nextjs";
import { Suspense, type ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ClientMessagesProvider } from "@/components/i18n/ClientMessages";
import { RouteFocusManager } from "@/components/RouteFocusManager";
import { SIGN_IN_PATH, SIGN_UP_PATH, accountPath } from "@/lib/account-hrefs";
import { clerkLocalizationFor } from "@/lib/clerk-localization";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getMessages, getTranslator } from "@/lib/i18n/messages";

/**
 * The document both root layouts render: `app/(en)/layout.tsx` for English
 * and `app/[lang]/layout.tsx` for the eleven translations. `<html lang>` is
 * set here, on the server, so a screen reader picks the page's voice from
 * the first word.
 */
export function SiteShell({ children, locale }: { children: ReactNode; locale: Locale }) {
  const t = getTranslator(locale, "common");
  const lang = langTag(locale);

  return (
    <ClerkProvider
      localization={clerkLocalizationFor(locale)}
      signInUrl={accountPath(locale, SIGN_IN_PATH)}
      signUpUrl={accountPath(locale, SIGN_UP_PATH)}
    >
      <html lang={lang}>
        <body className="font-sans">
          <ClientMessagesProvider lang={lang} locale={locale} messages={getMessages(locale, "client")}>
            <Suspense fallback={null}>
              <RouteFocusManager />
            </Suspense>
            <a
              className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-ink focus:shadow"
              href="#main"
            >
              {t("skipLink")}
            </a>
            <Header locale={locale} />
            <main
              className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
              id="main"
              tabIndex={-1}
            >
              {children}
            </main>
            <Footer locale={locale} />
          </ClientMessagesProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
