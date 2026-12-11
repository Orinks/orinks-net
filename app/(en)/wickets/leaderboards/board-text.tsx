import type { ReactNode } from "react";
import { formatMessage, formatRich, pluralKey, type MessageValues } from "@/lib/i18n/format";
import { endsPhrase, scorePhrase, type Period } from "@/lib/wickets-leaderboards";
import { periodStart } from "@/lib/wickets-leaderboards/periods";
import { boardTime } from "@/lib/wickets-leaderboards/choice";
import { ordinal } from "@/lib/wickets-leaderboards/overview";
import english from "@/messages/en/wickets.json";

// The leaderboard's text for the client components, in the page's
// language. The page picks these keys (`board.*` in the wickets namespace)
// for its language and hands them over as a prop, so the browser gets only
// the one language. Without the prop (tests) the text is English.

type WicketsKey = keyof typeof english;
export type BoardKey = Extract<WicketsKey, `board.${string}`>;
export const BOARD_KEYS = (Object.keys(english) as WicketsKey[]).filter((key): key is BoardKey =>
  key.startsWith("board."),
);

export type BoardText = { lang: string; messages: Record<string, string> };

export const ENGLISH_BOARD_TEXT: BoardText = {
  lang: "en",
  messages: Object.fromEntries(BOARD_KEYS.map((key) => [key, english[key]])),
};

/** English keeps the site's long-standing US formats. */
function intlTag(lang: string) {
  return lang === "en" ? "en-US" : lang;
}

export function boardT(text: BoardText = ENGLISH_BOARD_TEXT) {
  const { lang, messages } = text;
  const english = lang === "en";
  const line = (key: string) => messages[key] ?? key;
  const t = (key: BoardKey, values?: MessageValues) => formatMessage(line(key), values, lang);
  /** A game's name stays English inside a translated line. */
  const name = (inner: ReactNode) => (english ? inner : <span lang="en">{inner}</span>);
  const rich = (key: BoardKey, values?: MessageValues, tags: Record<string, (inner: ReactNode) => ReactNode> = {}) =>
    formatRich(line(key), { g: name, ...tags }, values, lang);
  /** `{count}` English writes as digits, as it always has. */
  const plural = (base: string, count: number, values?: MessageValues) =>
    formatMessage(
      messages[pluralKey(base, count, lang)] ?? messages[`${base}#other`] ?? base,
      { count: english ? String(count) : count, ...values },
      lang,
    );
  const score = (value: number) => (english ? scorePhrase(value) : new Intl.NumberFormat(lang).format(value));
  /** "today", "yesterday", "December 1", "week of November 23", "October 2026". */
  const when = (choice: { period: Period; ago: number }, now: number) => {
    if (choice.ago <= 1) return t(`board.when.${choice.period}.${choice.ago}` as BoardKey);
    const start = periodStart(choice.period, boardTime(choice, now));
    const day = new Intl.DateTimeFormat(intlTag(lang), { month: "long", day: "numeric", timeZone: "UTC" }).format(start);
    switch (choice.period) {
      case "daily":
        return day;
      case "weekly":
        return t("board.when.weekOf", { date: day });
      case "monthly":
        return new Intl.DateTimeFormat(intlTag(lang), { month: "long", year: "numeric", timeZone: "UTC" }).format(start);
    }
  };
  const ends = (ms: number) =>
    english
      ? endsPhrase(ms)
      : new Intl.DateTimeFormat(lang, {
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
          timeZone: "UTC",
          timeZoneName: "short",
        }).format(ms);
  const place = (rank: number) => (english ? ordinal(rank) : t("board.place", { rank }));
  return { t, rich, plural, score, when, ends, place, lang, english };
}

export type BoardTranslator = ReturnType<typeof boardT>;
