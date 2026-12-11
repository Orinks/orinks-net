"use client";

import Link from "next/link";
import { ConvexProvider, ConvexReactClient, useQuery } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import { usePageT, type PageTranslator } from "@/components/i18n/PageMessages";
import { pluralKey } from "@/lib/i18n/format";
import { localeHref } from "@/lib/i18n/pages";
import { sentenceJoiner, translatePresence, type PresenceWords } from "@/lib/freight-fate-presence-text";
import englishBoard from "@/messages/en/ff-board.json";
import {
  normalizeFreightFateDisplayName,
  stillOnDuty,
  type FreightFatePresenceBoard,
  type FreightFatePresenceDriver,
} from "@/lib/freight-fate-presence";

/** The board's words: the `ff-board` lines in the page's language (from the
 * page's PageText), and on a translated page the game's cargo and tractor
 * names, so the game's status lines can be said in that language. The
 * English page has no `words` and shows the game's lines as sent. */
type BoardText = {
  t: PageTranslator<keyof typeof englishBoard & string>;
  words?: PresenceWords;
};
type BoardKey = keyof typeof englishBoard & string;

function say(text: BoardText, key: BoardKey, values?: Record<string, string | number>) {
  return text.t(key, values);
}

/** All the `ff-board` lines, for rebuilding a status line. */
function boardLines(text: BoardText): Record<string, string> {
  return Object.fromEntries(Object.keys(englishBoard).map((key) => [key, text.t(key as BoardKey)]));
}

/** Intl's language for this page: English keeps the US forms it always had. */
function intlLang(text: BoardText) {
  return text.t.locale === "en" ? "en-US" : text.t.lang;
}

/** How often the rendered list re-checks its own clock.
 *
 * Nothing is fetched on this tick. It exists because two things here change
 * with time alone and nothing writes to the backend to say so: a driver who
 * parks and goes quiet has to drop off, and every "updated N minutes ago" has
 * to stay true.
 */
const CLOCK_TICK_MS = 60_000;

/** The least time between two spoken notices.
 *
 * A subscription can deliver several changes a second. Without a floor here,
 * a burst of drivers setting off at once produces overlapping speech, each
 * notice cutting off the one before it and all of them cutting off whatever
 * the listener was actually reading. Anything inside the window is gathered
 * up and said once at the end of it.
 */
const NOTICE_THROTTLE_MS = 10_000;

function countPhrase(text: BoardText, count: number) {
  if (count === 0) {
    return say(text, "board.none");
  }

  // English has only #one and #other; another language may have more forms,
  // which the page's text carries under keys English does not have.
  const key = pluralKey("board.count", count, text.t.lang) as BoardKey;
  const line = text.t(key, { count });
  return line === key ? say(text, "board.count#other", { count }) : line;
}

/** Said only where the list really is a still frame: before the browser has
 * taken over, and for anyone without JavaScript. A reader has no page-load
 * cue either way, so this has to say which one they have. */
function checkedPhrase(text: BoardText, asOf: number) {
  const stamp = new Intl.DateTimeFormat(intlLang(text), {
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(asOf));

  return say(text, "board.checked", { time: stamp });
}

function updatedPhrase(text: BoardText, changedAt: number, asOf: number) {
  const ageMinutes = Math.round((asOf - changedAt) / 60_000);

  // Intl.RelativeTimeFormat throws on anything not finite, and this list is
  // built from a public endpoint, so a row missing its stamp would take the
  // whole section down rather than lose one phrase. Say nothing instead: the
  // driver, what they are doing and the link all still read.
  if (!Number.isFinite(ageMinutes)) {
    return "";
  }

  if (ageMinutes < 1) {
    return say(text, "board.updatedJustNow");
  }

  const ago = new Intl.RelativeTimeFormat(intlLang(text), { numeric: "auto" }).format(-ageMinutes, "minute");
  return say(text, "board.updated", { ago });
}

function sentence(text: string) {
  const trimmed = text.trim();

  if (!trimmed) {
    return "";
  }

  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function comparableSentence(text: string) {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .toLocaleLowerCase("en-US");
}

/** Alphabetical, always.
 *
 * The backend hands over the most recently changed drivers, which is the
 * right hundred to send and the wrong order to read: sorted by recency the
 * list reshuffles under anyone working down it, and a screen reader loses its
 * place every time a truck somewhere reports a few more percent. By name, an
 * update rewrites one line and moves nothing.
 */
function byName(drivers: FreightFatePresenceDriver[]) {
  return drivers
    .map((driver) => ({
      ...driver,
      displayName: normalizeFreightFateDisplayName(driver.displayName),
    }))
    .sort(
      (a, b) =>
        a.displayName.localeCompare(b.displayName, "en-US") ||
        a.driverId.localeCompare(b.driverId),
    );
}

type Row = { driver: FreightFatePresenceDriver; goneOffDuty: boolean };

/** Names that two rows would say identically.
 *
 * Stored display names are already unique, case-insensitively, so this is
 * normally empty and costs nothing. What the uniqueness rule does not cover
 * is a moderated name: a masked driver renders as "Driver ab12" from their
 * own id, which never goes through the uniqueness table and can collide with
 * another mask or with a name somebody legitimately chose. Two rows that
 * sound the same become two entries a listener cannot tell apart in a list of
 * links, so those -- and only those -- carry a discriminator.
 */
function spokenTwice(rows: Row[]) {
  const seen = new Map<string, number>();
  for (const { driver } of rows) {
    const key = driver.displayName.toLocaleLowerCase("en-US");
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return seen;
}

/** What a row says after the name. On a translated page the game's line is
 * rebuilt in the page's language; a line it cannot rebuild stays as sent,
 * marked English, and only the "updated" sentence after it is translated. */
function rowLine(text: BoardText, driver: FreightFatePresenceDriver, goneOffDuty: boolean, asOf: number) {
  const activity = driver.activity.trim();
  const detail = driver.detail.trim();
  const english = [
    sentence(activity),
    comparableSentence(detail) === comparableSentence(activity) ? "" : sentence(detail),
  ].filter(Boolean).join(" ");
  const when = goneOffDuty ? say(text, "board.wentOffDuty") : updatedPhrase(text, driver.changedAt, asOf);

  if (!text.words) {
    return `: ${[english, when].filter(Boolean).join(" ")}`;
  }
  const join = sentenceJoiner(text.t.lang);
  const after = say(text, "board.afterName");
  const translated = translatePresence(activity, detail, boardLines(text), text.words, text.t.lang);
  if (translated !== null) {
    return `${after}${[translated, when].filter(Boolean).join(join)}`;
  }
  return (
    <>
      {after}
      <span lang="en">{english}</span>
      {when ? `${join}${when}` : null}
    </>
  );
}

function DriverRows({
  rows,
  asOf,
  onFocusRow,
  text,
}: {
  rows: Row[];
  asOf: number;
  onFocusRow?: (driverId: string | null) => void;
  text: BoardText;
}) {
  const shared = spokenTwice(rows);

  return (
    <ul
      // Entering by list navigation, a hundred bare rows announce as "list,
      // 100 items" and nothing else.
      aria-label={say(text, "board.listLabel")}
      onFocus={(event) => {
        const id = (event.target as HTMLElement).dataset?.driverId;
        if (id) {
          onFocusRow?.(id);
        }
      }}
      onBlur={() => onFocusRow?.(null)}
    >
      {rows.map(({ driver, goneOffDuty }) => {
        const line = rowLine(text, driver, goneOffDuty, asOf);

        return (
          // Keyed by driver so React keeps a focused row's element alive when
          // the rows around it are added, removed or re-sorted.
          <li key={driver.driverId}>
            {driver.guest ? (
              // A guest has no profile, so its name is not a link.
              driver.displayName
            ) : (
            <Link
              href={localeHref(text.t.locale, `/freight-fate/drivers/${driver.driverId}`).href}
              data-driver-id={driver.driverId}
              // Heard out of context in a list of links, a bare display name
              // gives no clue that it leads anywhere. The visible text stays a
              // leading substring of this, so saying what is on screen still
              // works. The four characters are the tail of the driver's own
              // id, which never changes -- a discriminator that moved would be
              // worse than none.
              aria-label={
                (shared.get(driver.displayName.toLocaleLowerCase("en-US")) ?? 0) > 1
                  ? say(text, "board.profileLabelWithId", { name: driver.displayName, id: driver.driverId.slice(-4) })
                  : say(text, "board.profileLabel", { name: driver.displayName })
              }
            >
              {driver.displayName}
            </Link>
            )}
            {line}
          </li>
        );
      })}
    </ul>
  );
}

/** The still-frame list: what the server sent, and what anyone without
 * JavaScript keeps. */
function SnapshotBoard({ board, text }: { board: FreightFatePresenceBoard; text: BoardText }) {
  const rows = byName(board.drivers).map((driver) => ({ driver, goneOffDuty: false }));

  return (
    <>
      <p>{countPhrase(text, rows.length)}</p>
      <p>{checkedPhrase(text, board.asOf)}</p>
      <DriverRows rows={rows} asOf={board.asOf} text={text} />
    </>
  );
}

/** One always-mounted, screen-reader-only region, and everything spoken goes
 * through it.
 *
 * Never conditionally rendered: a region created and filled in the same
 * commit does not announce. Never a second region either -- JAWS drops
 * simultaneous writes to two of them, which is why the setup page settled on
 * one. The clear-then-set across two frames is what lets the same sentence be
 * said twice, since React will not re-fire an unchanged text node.
 */
function useAnnouncer() {
  const [message, setMessage] = useState("");

  const announce = useCallback((text: string) => {
    setMessage("");
    requestAnimationFrame(() => requestAnimationFrame(() => setMessage(text)));
  }, []);

  return { message, announce };
}

function LiveBoard({ initial, text }: { initial: FreightFatePresenceBoard; text: BoardText }) {
  const live = useQuery(api.freightFate.getLivePresenceBoard, {});
  const { message, announce } = useAnnouncer();

  // Until the browser has hydrated, render exactly what the server sent --
  // same drivers, same stamp, same wording. Judging freshness against a
  // browser clock before then would have the two disagree and React would
  // throw the markup away.
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(initial.asOf);
  const [focusedDriverId, setFocusedDriverId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // `live` stays undefined until the subscription answers, and forever if it
  // never does -- so a backend we cannot reach leaves the server's list on
  // screen instead of blanking it.
  //
  // Deliberately NOT paired with a "we lost the connection" line. The only
  // signal for that is hasEverConnected && !isWebSocketConnected, which is
  // equally true of an ordinary reconnect -- and the socket takes a visible
  // moment to come up on a normal page load, so the check fires on refreshes
  // where nothing is wrong. The reader cannot act on it either: the client
  // reconnects on its own. A line that is wrong more often than it is right,
  // about something nobody can do anything about, is worse than no line.
  const connected = mounted && live !== undefined;

  const onDuty = useMemo(() => {
    if (!connected) {
      return byName(initial.drivers);
    }
    return byName(live!.drivers.filter((driver) => stillOnDuty(driver, now)));
  }, [connected, initial.drivers, live, now]);

  // Drivers outlive the rows they came from, twice over: one who has just
  // left still has to be named in the notice about them leaving, and one the
  // listener is standing on has to stay renderable after the roster drops
  // them. Filled in an effect rather than during render, so a render is never
  // the thing that changes it.
  const lastKnown = useRef(new Map<string, FreightFatePresenceDriver>());

  // Speak only arrivals and departures, and only after the first live paint.
  // A driver reporting a few more percent of their trip changes a line and
  // says nothing, which is the whole point of diffing on who is here rather
  // than on what they are doing.
  const previousIds = useRef<Set<string> | null>(null);
  const pending = useRef({ arrived: [] as string[], departed: [] as string[] });
  const lastSpokeAt = useRef(0);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read by flushNotices, which may fire on a timer long after the render
  // that scheduled it.
  const onDutyCount = useRef(0);

  const flushNotices = useCallback(() => {
    const { arrived, departed } = pending.current;
    pending.current = { arrived: [], departed: [] };
    flushTimer.current = null;
    if (arrived.length === 0 && departed.length === 0) {
      return;
    }
    lastSpokeAt.current = Date.now();

    const nameOf = (id: string) => lastKnown.current.get(id)?.displayName ?? say(text, "board.someDriver");
    const changed = arrived.length + departed.length;
    announce(
      changed <= 2
        ? [
            ...arrived.map((id) => say(text, "board.arrived", { name: nameOf(id) })),
            ...departed.map((id) => say(text, "board.departed", { name: nameOf(id) })),
          ].join(sentenceJoiner(text.t.lang))
        : countPhrase(text, onDutyCount.current),
    );
  }, [announce, text]);

  useEffect(() => {
    onDutyCount.current = onDuty.length;

    // Learn every name on sight. A driver has to still be nameable one render
    // after they leave, both to be spoken about and to be held on screen
    // under a reader's focus.
    const learn = () => {
      for (const driver of onDuty) {
        lastKnown.current.set(driver.driverId, driver);
      }
    };

    // Nothing live has arrived yet, so there is nothing to compare against.
    // Leaving the baseline unset here is what keeps the page arriving from
    // being reported as every driver on it setting off at once: the still
    // frame the server sent is not a previous state, it is the same state
    // seen earlier.
    if (!connected) {
      previousIds.current = null;
      learn();
      return;
    }

    const ids = new Set(onDuty.map((driver) => driver.driverId));
    const previous = previousIds.current;
    previousIds.current = ids;

    // The first live list is the baseline, not news.
    if (!previous) {
      learn();
      return;
    }

    for (const driver of onDuty) {
      if (!previous.has(driver.driverId)) {
        pending.current.arrived.push(driver.driverId);
      }
    }
    for (const id of previous) {
      if (!ids.has(id)) {
        pending.current.departed.push(id);
      }
    }
    // After the diff, never before: a departing driver's name has to survive
    // long enough to be spoken.
    learn();
    if (pending.current.arrived.length === 0 && pending.current.departed.length === 0) {
      return;
    }

    const wait = Math.max(0, NOTICE_THROTTLE_MS - (Date.now() - lastSpokeAt.current));
    if (wait === 0) {
      flushNotices();
    } else if (flushTimer.current === null) {
      flushTimer.current = setTimeout(flushNotices, wait);
    }
  }, [onDuty, connected, flushNotices]);

  useEffect(
    () => () => {
      if (flushTimer.current !== null) {
        clearTimeout(flushTimer.current);
      }
    },
    [],
  );

  // A row the listener is standing on is never taken away underneath them.
  // Losing it would drop focus to the top of the document mid-read, and the
  // idle sweep makes that a routine event rather than a rare one: parking on
  // a row to think about it is exactly what the sweep punishes.
  const rows: Row[] = useMemo(() => {
    const base = onDuty.map((driver) => ({ driver, goneOffDuty: false }));
    if (!focusedDriverId || base.some((row) => row.driver.driverId === focusedDriverId)) {
      return base;
    }
    const held = lastKnown.current.get(focusedDriverId);
    if (!held) {
      return base;
    }
    return byName([...onDuty, held]).map((driver) => ({
      driver,
      goneOffDuty: driver.driverId === focusedDriverId,
    }));
  }, [onDuty, focusedDriverId]);

  return (
    <>
      <div aria-atomic="true" className="sr-only" role="status">
        {message}
      </div>

      {/* Counted from who is actually on duty, never from the rendered rows:
          a row held open under someone's focus is a courtesy to that reader,
          not a driver. */}
      <p>{countPhrase(text, onDuty.length)}</p>
      {/* Live, the list says nothing about itself: the status region above,
          announcing arrivals and departures, is the proof it is live; this
          count paragraph needs no live-region role (owner, 2026-09-21: no text that
          describes what the page already does). Only the still frame needs
          a line, because there the reader has to act to see anything newer. */}
      {connected ? null : <p>{checkedPhrase(text, initial.asOf)}</p>}

      <DriverRows
        rows={rows}
        asOf={connected ? now : initial.asOf}
        onFocusRow={setFocusedDriverId}
        text={text}
      />
    </>
  );
}

/** The drivers list, watching the backend for changes.
 *
 * Carries its own Convex client rather than borrowing the one under
 * /freight-fate/online: that one is bridged to a signed-in identity, and this
 * list is public. The query it subscribes to takes no arguments, so every
 * visitor watching shares a single cached execution on the backend and what
 * the list costs to run tracks what drivers do, not how many people are
 * looking at it.
 */
export function FreightFateDriversBoardLive({
  initial,
  words,
}: {
  initial: FreightFatePresenceBoard;
  /** The game's cargo and tractor names in the page's language; absent on the English page. */
  words?: PresenceWords;
}) {
  const t = usePageT("ff-board", englishBoard);
  const text = useMemo(() => ({ t, ...(words ? { words } : {}) }), [t, words]);
  const [client] = useState(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    return url ? new ConvexReactClient(url) : null;
  });

  if (!client) {
    return <SnapshotBoard board={initial} text={text} />;
  }

  return (
    <ConvexProvider client={client}>
      <LiveBoard initial={initial} text={text} />
    </ConvexProvider>
  );
}
