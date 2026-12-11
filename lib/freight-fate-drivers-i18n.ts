import { english } from "@/messages";
import { getMessages } from "@/lib/i18n/messages";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { translatePresence, type PresenceWords } from "@/lib/freight-fate-presence-text";

/**
 * Game words and status lines for the Freight Fate driver pages in the
 * page's language. The words are the game's own translations, written into
 * the `ff-game-words` namespace by scripts/ff-game-words.mjs. Profiles store
 * the English the game exported, so each word is found again by its English.
 */

type Kind = "achievement" | "category" | "title" | "cargo" | "truck" | "fleet" | "endorsement";

const englishWords = english["ff-game-words"] as Record<string, string>;

// English word to its key, per kind. Built once.
const byEnglish = new Map<Kind, Map<string, string>>();
for (const [key, text] of Object.entries(englishWords)) {
  const kind = key.slice(0, key.indexOf(".")) as Kind;
  if (key.endsWith(".description")) continue;
  let table = byEnglish.get(kind);
  if (!table) byEnglish.set(kind, (table = new Map()));
  if (!table.has(text)) table.set(text, key);
}

export type GameWords = {
  /** The word in the page's language, or null when the game has no such word. */
  word(kind: Kind, english: string): string | null;
  /** An achievement's name and description by its key. */
  achievement(key: string): { label: string; description?: string } | null;
};

export function gameWords(locale: Locale): GameWords {
  const words = getMessages(locale, "ff-game-words") as Record<string, string>;
  return {
    word(kind, text) {
      const key = byEnglish.get(kind)?.get(text);
      return key ? words[key] ?? null : null;
    },
    achievement(key) {
      const label = words[`achievement.${key}`];
      if (!label) return null;
      const description = words[`achievement.${key}.description`];
      return description ? { label, description } : { label };
    },
  };
}

/** Cargo and tractor names, English to the page's language, for the live board. */
export function presenceWords(locale: Locale): PresenceWords {
  const words = getMessages(locale, "ff-game-words") as Record<string, string>;
  const out: PresenceWords = { cargo: {}, truck: {} };
  for (const [key, text] of Object.entries(englishWords)) {
    if (key.startsWith("cargo.")) out.cargo[text] = words[key];
    else if (key.startsWith("truck.")) out.truck[text] = words[key];
  }
  return out;
}

/**
 * A driver's status line on a translated page, or null on an English page
 * and for a line in a shape the page cannot rebuild (then it is shown as
 * sent, marked English).
 */
export function presenceLine(locale: Locale, activity: string, detail: string): string | null {
  if (locale === "en") return null;
  return translatePresence(activity, detail, getMessages(locale, "ff-board"), presenceWords(locale), langTag(locale));
}
