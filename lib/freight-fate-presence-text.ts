import { formatMessage } from "@/lib/i18n/format";

/**
 * A driver's status line, rebuilt in another language.
 *
 * The game sends what a driver is doing as two English strings, `activity`
 * and `detail`, already assembled ("Driving: Provo, Utah to Wells, Nevada",
 * "general freight, 10% there, aero cruiser, listening to KSL"). The English
 * pages show them as sent. A translated page reads them back into their
 * parts here and says each part as a whole sentence of its own language,
 * from the `presence.*` lines of the `ff-drivers` namespace. Place, station
 * and song names stay as written.
 *
 * Every shape comes from the game's presence code (discord_presence.rs
 * driving_presence, and the presence() of the terminal, pickup, delivery,
 * rest, roadside and pause states). A line in a shape not listed here, from
 * an older or newer game, returns null, and the page shows the English line
 * marked as English rather than a half-translated one.
 *
 * Browser-safe: no message files are imported, so the live drivers board can
 * use it with only the lines it is handed.
 */

/** The lines this needs: the `presence.*` keys of `ff-drivers`. */
export type PresenceMessages = Record<string, string>;

/** English game word to its translation, for cargo and tractors. */
export type PresenceWords = { cargo: Record<string, string>; truck: Record<string, string> };

type Sentence = { key: string; values?: Record<string, string> };

// Keep equal to RADIO_CLAUSE in convex/freightFate.ts and the game.
const RADIO_CLAUSE = "listening to ";

const FIXED_ACTIVITIES: Record<string, string> = {
  "Paused": "presence.paused",
  "At the terminal": "presence.terminal",
  "Resting at a stop": "presence.resting",
  "Pulled over": "presence.pulledOver",
  "Loaded and ready to roll": "presence.loaded",
  "Loading at the dock": "presence.loading",
  "At a pickup facility": "presence.atPickup",
  "Delivering": "presence.delivering",
  "In the main menu": "presence.mainMenu",
};

/** "A to B", split once. Null when " to " is missing or appears twice. */
function fromTo(text: string) {
  const parts = text.split(" to ");
  return parts.length === 2 && parts[0] && parts[1] ? { origin: parts[0], destination: parts[1] } : null;
}

function activitySentence(activity: string): { sentence: Sentence; kind: "haul" | "pickup" | "facility" | "delivering" | "terminal" | "any" | "none" } | null {
  const fixed = FIXED_ACTIVITIES[activity];
  if (fixed) {
    const kind = activity === "At the terminal" ? "terminal"
      : activity === "Delivering" ? "delivering"
        : activity === "In the main menu" ? "none"
          : activity.startsWith("Load") || activity === "At a pickup facility" ? "facility"
            : "any";
    return { sentence: { key: fixed }, kind };
  }
  if (activity === "Driving empty to a pickup") return { sentence: { key: "presence.emptyToPickup" }, kind: "pickup" };
  const empty = /^Driving empty to a pickup in (.+)$/.exec(activity);
  if (empty) return { sentence: { key: "presence.emptyToPickupIn", values: { place: empty[1] } }, kind: "pickup" };

  const verb = /^(Driving|Stopped)(: | to | a route$)(.*)$/.exec(activity);
  if (!verb) return null;
  const stem = verb[1] === "Driving" ? "presence.driving" : "presence.stopped";
  if (verb[2] === " a route") return { sentence: { key: `${stem}Route` }, kind: "haul" };
  if (verb[2] === " to ") {
    return verb[3] ? { sentence: { key: `${stem}To`, values: { destination: verb[3] } }, kind: "haul" } : null;
  }
  const route = fromTo(verb[3]);
  return route ? { sentence: { key: `${stem}FromTo`, values: route }, kind: "haul" } : null;
}

function radioSentence(clause: string): Sentence | null {
  const body = clause.slice(RADIO_CLAUSE.length);
  if (!body) return null;
  const colon = body.indexOf(": ");
  return colon > 0
    ? { key: "presence.radioSong", values: { station: body.slice(0, colon), song: body.slice(colon + 2) } }
    : { key: "presence.radio", values: { station: body } };
}

/** The sentences of a hauling detail: cargo, progress, tractor. */
function haulSentences(detail: string, words: PresenceWords, lang: string): Sentence[] | null {
  const pickup = /^(?:Picking up (.+), )?(\d{1,3})% there$/.exec(detail);
  const drive = /^(?:(.+?), )?(\d{1,3})% there(?:, (.+))?$/.exec(detail);
  const percent = (value: string) => new Intl.NumberFormat(lang, { style: "percent" }).format(Number(value) / 100);
  if (pickup) {
    const out: Sentence[] = [];
    if (pickup[1]) {
      const cargo = words.cargo[pickup[1]];
      if (!cargo) return null;
      out.push({ key: "presence.pickingUp", values: { cargo } });
    }
    out.push({ key: "presence.progress", values: { percent: percent(pickup[2]) } });
    return out;
  }
  if (drive) {
    const out: Sentence[] = [];
    if (drive[1]) {
      const cargo = words.cargo[drive[1]];
      if (!cargo) return null;
      out.push({ key: "presence.hauling", values: { cargo } });
    }
    out.push({ key: "presence.progress", values: { percent: percent(drive[2]) } });
    if (drive[3]) {
      const truck = words.truck[drive[3]];
      if (!truck) return null;
      out.push({ key: "presence.tractor", values: { truck } });
    }
    return out;
  }
  return null;
}

/** "cargo for place" (a pickup dock) or "cargo to place" (a delivery). */
function cargoToPlace(detail: string, joiner: " for " | " to ", key: string, words: PresenceWords): Sentence[] | null {
  const at = detail.indexOf(joiner);
  if (at < 1) return null;
  const cargo = words.cargo[detail.slice(0, at)];
  const destination = detail.slice(at + joiner.length);
  return cargo && destination ? [{ key, values: { cargo, destination } }] : null;
}

/**
 * The status line in the page's language, or null when the game's line is
 * in a shape this does not know. `messages` must hold the `presence.*` lines.
 */
export function translatePresence(
  activity: string,
  detail: string,
  messages: PresenceMessages,
  words: PresenceWords,
  lang: string,
): string | null {
  const head = activitySentence(activity.trim());
  if (!head) return null;

  let rest = detail.trim();
  let radio: Sentence | null = null;
  if (rest.startsWith(RADIO_CLAUSE)) {
    radio = radioSentence(rest);
    rest = "";
  } else {
    const at = rest.indexOf(`, ${RADIO_CLAUSE}`);
    if (at !== -1) {
      radio = radioSentence(rest.slice(at + 2));
      rest = rest.slice(0, at);
    }
  }
  if (detail.includes(RADIO_CLAUSE) && !radio) return null;

  let sentences: Sentence[] = [head.sentence];
  if (rest) {
    let body: Sentence[] | null = null;
    switch (head.kind) {
      case "terminal": {
        const area = /^(.+) service area$/.exec(rest);
        body = area ? [{ key: "presence.serviceArea", values: { city: area[1] } }] : null;
        break;
      }
      case "delivering":
        body = cargoToPlace(rest, " to ", "presence.deliveringTo", words);
        // "Delivering. Delivering this to there." says one thing twice.
        if (body) sentences = [];
        break;
      case "facility":
        body = cargoToPlace(rest, " for ", "presence.loadFor", words);
        break;
      case "haul":
      case "pickup":
        body = haulSentences(rest, words, lang);
        break;
      case "any":
        // Paused, resting or pulled over: the detail of whatever was going on.
        body = haulSentences(rest, words, lang) ?? cargoToPlace(rest, " for ", "presence.loadFor", words);
        break;
      case "none":
        body = null;
        break;
    }
    if (!body) return null;
    sentences = [...sentences, ...body];
  }
  if (radio) sentences.push(radio);

  const text: string[] = [];
  for (const sentence of sentences) {
    const template = messages[sentence.key];
    if (!template) return null;
    text.push(formatMessage(template, sentence.values, lang));
  }
  return text.join(sentenceJoiner(lang));
}

/** What goes between two sentences: nothing in Chinese and Japanese. */
export function sentenceJoiner(lang: string) {
  return /^(ja|zh)\b/.test(lang) ? "" : " ";
}

/** A date and time in Eastern time, written the page's way. English keeps
 * its "EST"; other languages name the zone in words ("hora oriental",
 * "米国東部時間"), since their short forms read as "GMT-5". */
export function easternDateTime(lang: string, value: number): string {
  if (lang === "en" || lang === "en-US") {
    return new Intl.DateTimeFormat(lang, {
      dateStyle: "long", timeStyle: "long", timeZone: "America/New_York", timeZoneName: undefined,
    }).format(new Date(value));
  }
  return new Intl.DateTimeFormat(lang, {
    year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit",
    timeZone: "America/New_York", timeZoneName: "longGeneric",
  }).format(new Date(value));
}
