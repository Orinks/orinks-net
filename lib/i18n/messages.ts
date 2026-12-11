import type { ReactNode } from "react";
import { english, translations, type Namespace } from "@/messages";
import {
  formatMessage,
  formatRich,
  pluralKey,
  type MessageValues,
  type TagRenderers,
} from "@/lib/i18n/format";
import { langTag, type Locale } from "@/lib/i18n/locales";

export type { Namespace } from "@/messages";

type English = typeof english;
export type MessageKey<N extends Namespace> = keyof English[N] & string;
type PluralBase<N extends Namespace> = {
  [K in MessageKey<N>]: K extends `${infer Base}#other` ? Base : never;
}[MessageKey<N>];

/**
 * The text of one namespace in one language, as a flat map of key to text.
 * A line with no translation falls back to its English; the translation
 * check fails the test run long before that can ship.
 */
export function getMessages<N extends Namespace>(locale: Locale, namespace: N): Record<MessageKey<N>, string> {
  const source = english[namespace] as Record<string, string>;
  if (locale === "en") return source as Record<MessageKey<N>, string>;
  const translated = translations[locale][namespace];
  const out: Record<string, string> = {};
  for (const key of Object.keys(source)) {
    out[key] = translated[key]?.t || source[key];
  }
  // Plural forms English does not have (`#few`, `#many`) exist only in the
  // translation; without them Russian or Polish would always say `#other`.
  for (const [key, line] of Object.entries(translated)) {
    if (!(key in out) && key.includes("#") && line.t) out[key] = line.t;
  }
  return out as Record<MessageKey<N>, string>;
}

/**
 * Only the named keys of a namespace, for a client component's props, so a
 * page never ships text it does not show.
 */
export function pickMessages<N extends Namespace, K extends MessageKey<N>>(
  locale: Locale,
  namespace: N,
  keys: readonly K[],
): Record<K, string> {
  const all = getMessages(locale, namespace);
  const out = {} as Record<K, string>;
  for (const key of keys) out[key] = all[key];
  return out;
}

export type Translator<N extends Namespace> = {
  (key: MessageKey<N>, values?: MessageValues): string;
  /** A sentence with tags, such as a link inside it. */
  rich(key: MessageKey<N>, tags: TagRenderers, values?: MessageValues): ReactNode;
  /** The plural form for `count`; `{count}` is filled in, formatted. */
  plural(key: PluralBase<N>, count: number, values?: MessageValues): string;
  locale: Locale;
  lang: string;
};

/** Server components get their text from here. */
export function getTranslator<N extends Namespace>(locale: Locale, namespace: N): Translator<N> {
  const messages = getMessages(locale, namespace) as Record<string, string>;
  const lang = langTag(locale);
  const t = ((key: string, values?: MessageValues) => formatMessage(messages[key] ?? key, values, lang)) as unknown as Translator<N>;
  t.rich = (key, tags, values) => formatRich(messages[key] ?? key, tags, values, lang);
  t.plural = (key, count, values) => {
    const text = messages[pluralKey(key, count, lang)] ?? messages[`${key}#other`] ?? key;
    return formatMessage(text, { count, ...values }, lang);
  };
  t.locale = locale;
  t.lang = lang;
  return t;
}

/** A number in the page's language. */
export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(langTag(locale)).format(value);
}

/** A date in the page's language. */
export function formatDateTime(locale: Locale, date: Date | string | number, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(langTag(locale), options).format(new Date(date));
}
