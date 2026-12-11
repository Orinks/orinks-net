import { Fragment, createElement, type ReactNode } from "react";

/**
 * Message formatting shared by server and client components. No message
 * files are imported here, so a client component that uses it ships only
 * the text it is handed.
 *
 * A message is plain text with two kinds of marks:
 * - `{name}` is a placeholder, filled from `values`.
 * - `<tag>text</tag>` wraps part of a sentence, such as a link. The caller
 *   maps each tag name to a function that renders its text. Tags do not
 *   nest; a sentence never needs more than one level.
 */
export type MessageValues = Record<string, string | number>;
export type TagRenderers = Record<string, (chunks: ReactNode) => ReactNode>;

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;
const TAG = /<([A-Za-z][A-Za-z0-9]*)>([\s\S]*?)<\/\1>/g;

function fill(text: string, values: MessageValues | undefined, lang: string) {
  if (!values) return text;
  return text.replace(PLACEHOLDER, (whole, name: string) => {
    const value = values[name];
    if (value === undefined) return whole;
    return typeof value === "number" ? new Intl.NumberFormat(lang).format(value) : value;
  });
}

/** Fills the placeholders of a message that has no tags. */
export function formatMessage(text: string, values: MessageValues | undefined, lang: string): string {
  return fill(text, values, lang);
}

/** Fills the placeholders and renders each tag with its renderer. */
export function formatRich(
  text: string,
  tags: TagRenderers,
  values: MessageValues | undefined,
  lang: string,
): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(TAG)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(fill(text.slice(last, start), values, lang));
    const render = tags[match[1]];
    const inner = fill(match[2], values, lang);
    parts.push(createElement(Fragment, { key: index++ }, render ? render(inner) : inner));
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(fill(text.slice(last), values, lang));
  return parts.length === 1 ? parts[0] : createElement(Fragment, null, ...parts);
}

/** The placeholder names in a message, sorted, for the translation check. */
export function placeholdersOf(text: string): string[] {
  return Array.from(text.matchAll(PLACEHOLDER), (match) => match[1]).sort();
}

/** The tag names in a message, in order, for the translation check. */
export function tagsOf(text: string): string[] {
  return Array.from(text.matchAll(TAG), (match) => match[1]);
}

/**
 * The key of the plural form for `count`: `key#one`, `key#few` and so on,
 * as `Intl.PluralRules` names them for the language.
 */
export function pluralKey(key: string, count: number, lang: string): string {
  return `${key}#${new Intl.PluralRules(lang).select(count)}`;
}

/** The plural forms a language needs, from `Intl.PluralRules`. */
export function pluralForms(lang: string): string[] {
  return [...new Intl.PluralRules(lang).resolvedOptions().pluralCategories].sort();
}
