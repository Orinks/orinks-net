"use client";

import type { ReactNode } from "react";
import { usePageT, type PageTranslator } from "@/components/i18n/PageMessages";
import { pluralKey, type MessageValues, type TagRenderers } from "@/lib/i18n/format";
import { endsPhrase, scorePhrase, type Period } from "@/lib/wickets-leaderboards";
import { periodStart } from "@/lib/wickets-leaderboards/periods";
import { boardTime } from "@/lib/wickets-leaderboards/choice";
import { ordinal } from "@/lib/wickets-leaderboards/overview";
import englishText from "@/messages/en/wickets.json";

// The leaderboard's formats and phrases in the page's language, built on
// the page's text (`usePageT("wickets", ...)`, handed over by PageText).

type WicketsKey = keyof typeof englishText;
export type BoardKey = Extract<WicketsKey, `board.${string}`>;

/** English keeps the site's long-standing US formats. */
function intlTag(lang: string) {
  return lang === "en" ? "en-US" : lang;
}

/** The page's text for the board, in the page's language. */
export function useBoardT() {
  return boardT(usePageT("wickets", englishText));
}

export function boardT(pt: PageTranslator<WicketsKey>) {
  const lang = pt.lang;
  const english = lang === "en";
  const t = (key: BoardKey, values?: MessageValues) => pt(key, values);
  /** A game's name stays English inside a translated line. */
  const name = (inner: ReactNode) => (english ? inner : <span lang="en">{inner}</span>);
  const rich = (key: BoardKey, values?: MessageValues, tags: TagRenderers = {}) =>
    pt.rich(key, { g: name, ...tags }, values);
  /** `{count}` English writes as digits, as it always has. */
  const plural = (base: string, count: number, values?: MessageValues) =>
    pt(pluralKey(base, count, lang) as WicketsKey, { count: english ? String(count) : count, ...values });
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
