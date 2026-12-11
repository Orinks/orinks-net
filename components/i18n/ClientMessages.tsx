"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { formatMessage, type MessageValues } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";
import englishClient from "@/messages/en/client.json";

/**
 * Text for the client components (account menu, status panel, build
 * notifications), in the page's language. The root layout hands over the
 * one language's `client` namespace and nothing else, so the browser never
 * receives the other eleven. Without a provider (a component test, say) the
 * text is English.
 */
export type ClientMessageKey = keyof typeof englishClient;
export type ClientMessages = Record<ClientMessageKey, string>;

type ClientI18n = {
  locale: Locale;
  lang: string;
  messages: ClientMessages;
};

const ClientI18nContext = createContext<ClientI18n | null>(null);
const ENGLISH: ClientI18n = { lang: "en", locale: "en", messages: englishClient };

export function ClientMessagesProvider({
  children,
  lang,
  locale,
  messages,
}: ClientI18n & { children: ReactNode }) {
  const value = useMemo(() => ({ lang, locale, messages }), [lang, locale, messages]);
  return <ClientI18nContext.Provider value={value}>{children}</ClientI18nContext.Provider>;
}

export type ClientTranslator = {
  (key: ClientMessageKey, values?: MessageValues): string;
  locale: Locale;
  lang: string;
};

export function useClientT(): ClientTranslator {
  const context = useContext(ClientI18nContext) ?? ENGLISH;
  return useMemo(() => {
    const t = ((key: ClientMessageKey, values?: MessageValues) =>
      formatMessage(context.messages[key] ?? key, values, context.lang)) as ClientTranslator;
    t.locale = context.locale;
    t.lang = context.lang;
    return t;
  }, [context]);
}
