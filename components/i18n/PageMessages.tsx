"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { formatMessage, formatRich, pluralKey, type MessageValues, type TagRenderers } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

/**
 * Text for a page's own client components, in the page's language. The
 * page's server component hands over its namespaces (`getMessages`), so the
 * browser gets only that page's text in that one language. The root
 * layout's `client` namespace (ClientMessages.tsx) is for the shell; this
 * is for one page's forms.
 *
 * A component reads a namespace with `usePageT(namespace, english)`, where
 * `english` is the imported `messages/en/<namespace>.json`. With no provider
 * (the English pages, component tests) the text is that English.
 */
type PageMessagesValue = {
  locale: Locale;
  lang: string;
  namespaces: Record<string, Record<string, string>>;
};

const PageMessagesContext = createContext<PageMessagesValue | null>(null);

export function PageMessagesProvider({
  children,
  lang,
  locale,
  namespaces,
}: PageMessagesValue & { children: ReactNode }) {
  // A nested provider adds its namespaces to the ones above it.
  const parent = useContext(PageMessagesContext);
  const value = useMemo(
    () => ({ lang, locale, namespaces: { ...parent?.namespaces, ...namespaces } }),
    [lang, locale, namespaces, parent],
  );
  return <PageMessagesContext.Provider value={value}>{children}</PageMessagesContext.Provider>;
}

export type PageTranslator<K extends string> = {
  (key: K, values?: MessageValues): string;
  /** A sentence with tags, such as a link inside it. */
  rich(key: K, tags: TagRenderers, values?: MessageValues): ReactNode;
  /** The plural form of `key#…` for `count`; `{count}` is filled in, formatted. */
  plural(key: K extends `${infer Base}#other` ? Base : never, count: number, values?: MessageValues): string;
  locale: Locale;
  lang: string;
};

export function usePageT<E extends Record<string, string>>(
  namespace: string,
  english: E,
): PageTranslator<keyof E & string> {
  const context = useContext(PageMessagesContext);
  return useMemo(() => {
    const messages: Record<string, string> = context?.namespaces[namespace] ?? english;
    const lang = context?.lang ?? "en";
    const text = (key: string) => messages[key] ?? english[key] ?? key;
    const t = ((key: string, values?: MessageValues) => formatMessage(text(key), values, lang)) as PageTranslator<
      keyof E & string
    >;
    t.rich = (key, tags, values) => formatRich(text(key), tags, values, lang);
    t.plural = (key, count, values) =>
      formatMessage(messages[pluralKey(key, count, lang)] ?? text(`${key}#other`), { count, ...values }, lang);
    t.locale = context?.locale ?? "en";
    t.lang = lang;
    return t;
  }, [context, namespace, english]);
}
