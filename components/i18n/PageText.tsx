import type { ReactNode } from "react";
import { PageMessagesProvider } from "@/components/i18n/PageMessages";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getMessages, type Namespace } from "@/lib/i18n/messages";

/**
 * Hands a page's namespaces, in its language, to the page's client
 * components (`usePageT`). English pages need nothing: with no provider the
 * client components read their English from the imported file.
 */
export function PageText({
  children,
  locale,
  namespaces,
}: {
  children: ReactNode;
  locale: Locale;
  namespaces: readonly Namespace[];
}) {
  if (locale === "en") return <>{children}</>;
  const messages = Object.fromEntries(namespaces.map((namespace) => [namespace, getMessages(locale, namespace)]));
  return (
    <PageMessagesProvider lang={langTag(locale)} locale={locale} namespaces={messages}>
      {children}
    </PageMessagesProvider>
  );
}
