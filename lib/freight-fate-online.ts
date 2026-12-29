import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { freightFateSaveSlotName, splitFreightFateSaveSlotName } from "./freight-fate-save-name";
import { FREIGHT_FATE_PROFILE_SUMMARY_EVENTS, freightFateProfileSummary } from "./freight-fate-profile-summary";
import { anyApi } from "convex/server";
import { getConvexClient } from "@/lib/convex";
import type {
  FreightFateDirectoryDriver,
  FreightFateDriverDirectory,
  FreightFatePresenceBoard,
  FreightFatePresenceDriver,
} from "./freight-fate-presence";
import { formatUserCode } from "@/convex/freightFateActivation";
import { normalizeFreightFateDriverId } from "@/convex/freightFateRequest";
import { guestName } from "@/lib/hearken-online";
import type { Locale } from "@/lib/i18n/locales";
import { localeHref } from "@/lib/i18n/pages";

export type FreightFateVisibility = "public" | "private" | "unlisted";

export function hashFreightFateToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// Defined in convex/freightFateRequest.ts so the Convex HTTP router can parse
// the game's requests the same way; re-exported for the routes that import
// them from here.
export {
  freightFateClientVersion,
  normalizeFreightFateDriverId,
  normalizeFreightFateToken,
} from "@/convex/freightFateRequest";

// Defined in lib/freight-fate-presence.ts so the browser half of the drivers
// list can use it as well; re-exported here for the server-side callers that
// have always found it in this module.
export { normalizeFreightFateDisplayName } from "./freight-fate-presence";

export function normalizeFreightFateVisibility(value: unknown): FreightFateVisibility {
  if (value === "public" || value === "unlisted") {
    return value;
  }
  return "private";
}

export function normalizeFreightFateEventText(value: unknown, label: string, maxLength: number) {
  if (typeof value !== "string") {
    throw new Error(`${label} is required.`);
  }

  const text = value.trim().replace(/\s+/g, " ");

  if (!text) {
    throw new Error(`${label} is required.`);
  }

  return text.slice(0, maxLength);
}

// Mirrors the game's profile-filename sanitizer (alnum, space, dash,
// underscore) so a slot name round-trips between the local file and the
// cloud slot unchanged.
export function normalizeFreightFateSaveName(value: unknown) {
  if (typeof value !== "string") {
    throw new Error("Save name is required.");
  }

  const { base, suffix } = splitFreightFateSaveSlotName(value);
  const saveName = freightFateSaveSlotName(base) + suffix;

  if (saveName.length > 64) {
    throw new Error("Save name is too long.");
  }

  return saveName;
}

// Matches MAX_SAVE_BYTES in convex/freightFateSaves.ts; checked here first so
// an oversized upload fails with a clear 413 before reaching Convex.
export const FREIGHT_FATE_MAX_SAVE_BYTES = 900 * 1024;

export function decodeFreightFateSaveContent(value: unknown) {
  if (typeof value !== "string" || !value) {
    throw new Error("Save content is required.");
  }

  const bytes = Buffer.from(value, "base64");
  // Reject strings that are not valid base64 rather than silently storing
  // whatever Buffer salvaged from them.
  if (bytes.length === 0 || Buffer.from(bytes).toString("base64").replace(/=+$/, "") !== value.replace(/=+$/, "")) {
    throw new Error("Save content must be base64.");
  }

  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

export async function postFreightFateSave(input: {
  driverId: string;
  driverToken: string;
  saveName: string;
  saveVersion: number;
  parentRevision: number | null;
  contentHash: string;
  content: ArrayBuffer;
  summary: string;
  meaningfulPlay?: unknown;
  clientVersion?: string;
  reviewAware?: boolean;
  copiedFrom?: string;
}) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.action(anyApi.freightFateSaveActions.uploadValidatedSave, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    saveName: normalizeFreightFateSaveName(input.saveName),
    saveVersion: input.saveVersion,
    parentRevision: input.parentRevision,
    contentHash: input.contentHash,
    content: input.content,
    summary: input.summary.trim().replace(/\s+/g, " ").slice(0, 160),
    ...(input.meaningfulPlay !== undefined
      ? { meaningfulPlay: input.meaningfulPlay }
      : {}),
    ...(input.clientVersion ? { clientVersion: input.clientVersion } : {}),
    ...(input.reviewAware ? { reviewAware: true } : {}),
    ...(input.copiedFrom ? { copiedFrom: input.copiedFrom } : {}),
  });
}

export async function listFreightFateSaves(input: { driverId: string; driverToken: string }) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.query(anyApi.freightFateSaves.listSaves, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
  });
}

export async function deleteFreightFateSaveSlot(input: {
  driverId: string;
  driverToken: string;
  saveName: string;
}) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.mutation(anyApi.freightFateSaves.deleteSaveSlot, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    saveName: normalizeFreightFateSaveName(input.saveName),
  });
}

export async function setFreightFatePublicSave(input: {
  driverId: string;
  driverToken: string;
  saveName: string | null;
}) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.mutation(anyApi.freightFateSaves.setPublicSave, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    saveName: input.saveName === null ? null : normalizeFreightFateSaveName(input.saveName),
    now: Date.now(),
  });
}

export async function downloadFreightFateSave(input: {
  driverId: string;
  driverToken: string;
  saveName: string;
  revision?: number;
}) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.action(anyApi.freightFateSaveActions.downloadValidatedSave, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    saveName: normalizeFreightFateSaveName(input.saveName),
    ...(input.revision === undefined ? {} : { revision: input.revision }),
    now: Date.now(),
  });
}

export async function postFreightFateDriverEvent(input: {
  driverId: string;
  driverToken: string;
  eventId: string;
  eventType: string;
  summary: string;
  occurredAt?: number;
}) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  const now = Date.now();

  return client.mutation(anyApi.freightFate.recordDriverEvent, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    eventId: normalizeFreightFateEventText(input.eventId, "Event ID", 96),
    eventType: normalizeFreightFateEventText(input.eventType, "Event type", 48),
    summary: normalizeFreightFateEventText(input.summary, "Summary", 280),
    occurredAt: input.occurredAt ?? now,
    now,
  });
}

type FreightFateDeliveryText = {
  cargo: string; weightPounds: number; origin: string;
  destination: string; distanceMiles: number; onTime: boolean; notableCondition?: string;
};

/** Version 2 adds catalog keys and road conditions (convex/freightFate.ts). */
export type FreightFateDeliveryPayload =
  | ({ version: 1 } & FreightFateDeliveryText)
  | ({
    version: 2; cargoKey: string; originKey: string; destinationKey: string;
    conditions?: { weather?: string[]; chainLaw?: boolean; workZones?: number; scales?: number; inspections?: number };
  } & FreightFateDeliveryText);

export async function postFreightFateDelivery(input: {
  driverId: string; driverToken: string; eventId: string; occurredAt: number;
  payload: FreightFateDeliveryPayload;
}) {
  const client = getConvexClient();
  if (!client) return null;
  return client.mutation(anyApi.freightFate.publishDeliveryCompleted, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    eventId: normalizeFreightFateEventText(input.eventId, "Event ID", 96),
    occurredAt: input.occurredAt, payload: input.payload, now: Date.now(),
  });
}

export async function postFreightFateAchievement(input: {
  driverId: string; driverToken: string; eventId: string; achievementKey: string;
  name: string; description: string; earnedAt: number;
}) {
  const client = getConvexClient();
  if (!client) return null;
  return client.mutation(anyApi.freightFate.publishAchievementEarned, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    eventId: normalizeFreightFateEventText(input.eventId, "Event ID", 96),
    achievementKey: normalizeFreightFateEventText(input.achievementKey, "Achievement key", 96),
    name: normalizeFreightFateEventText(input.name, "Achievement name", 100),
    description: normalizeFreightFateEventText(input.description, "Achievement description", 240),
    earnedAt: input.earnedAt, now: Date.now(),
  });
}

export async function postFreightFateCareerMilestone(input: {
  driverId: string; driverToken: string; eventId: string;
  milestoneType: "first_delivery" | "career_level"; level?: number; occurredAt: number;
}) {
  const client = getConvexClient();
  if (!client) return null;
  return client.mutation(anyApi.freightFate.publishCareerMilestone, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    eventId: normalizeFreightFateEventText(input.eventId, "Event ID", 96),
    milestoneType: input.milestoneType, ...(input.level === undefined ? {} : { level: input.level }),
    occurredAt: input.occurredAt, now: Date.now(),
  });
}

export const FREIGHT_FATE_UPDATES_SNAPSHOT_TAG = "freight-fate-public-updates";

// How long a page of the public feed may be reused. Unlike the presence board
// this has no correctness ceiling to stay inside -- the feed is finished
// deliveries, which nobody acts on and which never stop being true -- so the
// only question is how stale a page may look. Two minutes reads as live.
export const FREIGHT_FATE_UPDATES_SNAPSHOT_SECONDS = 120;

async function readFreightFatePublicUpdates(limit: number, before?: { occurredAt: number; eventId: string }) {
  const client = getConvexClient();
  if (!client) return null;
  return client.query(anyApi.freightFate.getPublicUpdates, { limit, ...(before ? { before } : {}) });
}

/** A page of the public feed, cached per (limit, cursor).
 *
 * This is what caps backend reads, the same job the presence snapshot does.
 * Uncached, every server render read the feed afresh, so cost tracked page
 * views rather than the number of deliveries actually finishing -- and the
 * traffic that dominates is a crawler walking the "Older updates" chain in
 * bursts, not players. Measured 2026-08-11: 17 KB per call, ~170 calls an
 * hour, two thirds of the whole deployment's database I/O.
 */
export const getFreightFatePublicUpdates = unstable_cache(
  (limit = 20, before?: { occurredAt: number; eventId: string }) =>
    readFreightFatePublicUpdates(limit, before),
  [FREIGHT_FATE_UPDATES_SNAPSHOT_TAG],
  {
    revalidate: FREIGHT_FATE_UPDATES_SNAPSHOT_SECONDS,
    tags: [FREIGHT_FATE_UPDATES_SNAPSHOT_TAG],
  },
);

// The driver newspaper (convex/freightFatePaper.ts). An edition changes once
// a week and its brief once a day, so five minutes costs nothing a reader
// would notice. Both reads share one cache, keyed by what was asked for; the
// backend answers null while FREIGHT_FATE_PAPER is off or nothing is
// published. Signed-out reads only: a preview edition, which only the owner
// may see, never goes through this cache.
export const FREIGHT_FATE_PAPER_SNAPSHOT_SECONDS = 300;
export const FREIGHT_FATE_PAPER_SNAPSHOT_TAG = "freight-fate-paper";

const cachedFreightFatePaper = unstable_cache(
  async (what: "edition" | "list", issue?: number) => {
    const client = getConvexClient();
    if (!client) return null;
    return what === "list"
      ? client.query(anyApi.freightFatePaper.listEditions, {})
      : client.query(anyApi.freightFatePaper.getEdition, issue === undefined ? {} : { issue });
  },
  [FREIGHT_FATE_PAPER_SNAPSHOT_TAG],
  { revalidate: FREIGHT_FATE_PAPER_SNAPSHOT_SECONDS, tags: [FREIGHT_FATE_PAPER_SNAPSHOT_TAG] },
);

/** The latest published edition, or one by issue number, rendered; null when none. */
export function getFreightFatePaperEdition(issue?: number) {
  return cachedFreightFatePaper("edition", issue);
}

/** Every published issue's number and dates, newest first; null when the paper is off. */
export function getFreightFatePaperEditions() {
  return cachedFreightFatePaper("list");
}

// Defined in lib/freight-fate-presence.ts, which the browser can import and
// this module cannot be (node:crypto, above). Re-exported here so the
// server-side callers below keep reading as one module.
export type {
  FreightFateDirectoryDriver,
  FreightFateDriverDirectory,
  FreightFatePresenceBoard,
  FreightFatePresenceDriver,
};

export const FREIGHT_FATE_PRESENCE_SNAPSHOT_TAG = "freight-fate-presence-board";

// How long a display snapshot may be reused. Kept well inside the server's
// PRESENCE_TTL_MS so a cached roster still describes drivers the server would
// agree are on duty.
export const FREIGHT_FATE_PRESENCE_SNAPSHOT_SECONDS = 60;

/** Authoritative, uncached read of who is on duty right now.
 *
 * Every call reaches the backend, so this is the expensive path -- reserve it
 * for decisions, not for display. When something actionable is built on
 * presence (a CB channel by range, joining a convoy, messaging a driver), the
 * action must confirm against this rather than against a snapshot: acting on a
 * cached roster means offering the player a driver who has already signed off,
 * and a failure the player cannot make sense of. Anything that merely *shows*
 * the board wants getFreightFatePresenceBoardSnapshot instead.
 *
 * Returns null when online presence is not configured (no Convex client);
 * anything else that goes wrong throws.
 */
export async function getFreightFateLivePresenceBoard(): Promise<FreightFatePresenceBoard | null> {
  const client = getConvexClient();

  if (!client) {
    if (process.env.NODE_ENV === "production") {
      // Not configured in production means an env-var problem, and the board
      // simply omits itself -- silently, and with nothing thrown to catch.
      // Leave a trace so it is not invisible from both sides at once.
      console.warn("Freight Fate online presence is not configured; the drivers board will be omitted.");
    }

    return null;
  }

  return client.query(anyApi.freightFate.getPresenceBoard, { now: Date.now() });
}

/** The board as a cached snapshot, for anything that displays it.
 *
 * The whole payload is cached together, `asOf` included, so a snapshot stays
 * true to itself: every "updated N minutes ago" phrase is measured against the
 * same stamp the page shows. Callers therefore never need to re-derive ages
 * against a live clock, which is what would make a cached board lie.
 *
 * This is what caps backend reads. Without it, read volume tracks page views
 * and API polling rather than the number of people actually driving.
 */
const cachedPresenceBoardSnapshot = unstable_cache(
  getFreightFateLivePresenceBoard,
  [FREIGHT_FATE_PRESENCE_SNAPSHOT_TAG],
  {
    revalidate: FREIGHT_FATE_PRESENCE_SNAPSHOT_SECONDS,
    tags: [FREIGHT_FATE_PRESENCE_SNAPSHOT_TAG],
  },
);

export function getFreightFatePresenceBoardSnapshot() {
  return freshSnapshot(cachedPresenceBoardSnapshot, getFreightFateLivePresenceBoard);
}

// The oldest snapshot a reader may be handed. The cache serves the entry it
// has to the first request after the minute is up and rebuilds it in the
// background (stale while revalidating), which is fine while readers keep
// coming and wrong after a quiet spell: the first player to open the driver
// directory in a day got the day-old list, with every driver since then
// "not seen on duty yet", and the game aged those stamps against its own
// clock. Past this age the reader gets a live read instead; the background
// rebuild the stale hit already started refreshes the cache for the next one,
// so a quiet spell costs one extra backend read, not one per reader.
export const FREIGHT_FATE_SNAPSHOT_MAX_AGE_MS = 3 * FREIGHT_FATE_PRESENCE_SNAPSHOT_SECONDS * 1000;

/** The cached snapshot while it is recent, a live read once it is not. */
export async function freshSnapshot<T extends { asOf: number }>(
  cached: () => Promise<T | null>,
  live: () => Promise<T | null>,
  now = Date.now(),
): Promise<T | null> {
  const snapshot = await cached();

  if (snapshot && now - snapshot.asOf > FREIGHT_FATE_SNAPSHOT_MAX_AGE_MS) {
    return live();
  }

  return snapshot;
}

export const FREIGHT_FATE_DIRECTORY_SNAPSHOT_TAG = "freight-fate-driver-directory";

/** Every driver with a public profile and when they were last on duty, as a
 * cached snapshot.
 *
 * Same treatment as the board snapshot, for the same reason: the directory
 * page and the game's directory GET are public and unauthenticated, so this
 * is what keeps backend reads at one a minute rather than one a viewer. The
 * whole payload is cached with its `asOf`, so every "last on duty" age is
 * measured from the moment the list was actually read.
 *
 * Returns null when online presence is not configured, like the board.
 */
async function getFreightFateLiveDriverDirectory(): Promise<FreightFateDriverDirectory | null> {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.query(anyApi.freightFate.getDriverDirectory, { now: Date.now() });
}

const cachedDriverDirectorySnapshot = unstable_cache(
  getFreightFateLiveDriverDirectory,
  [FREIGHT_FATE_DIRECTORY_SNAPSHOT_TAG],
  {
    revalidate: FREIGHT_FATE_PRESENCE_SNAPSHOT_SECONDS,
    tags: [FREIGHT_FATE_DIRECTORY_SNAPSHOT_TAG],
  },
);

/** The directory with who is on duty taken from the drivers list's own
 * snapshot.
 *
 * The two snapshots are cached on their own clocks, so for up to a few
 * minutes after anyone came on or went off duty they named different
 * drivers: five on the list, four in the directory, read one after the other
 * (2026-09-26). The list is the answer to "who is on duty", so the directory
 * borrows it rather than keeping a second opinion. A driver on the list whose
 * profile the directory has not read yet joins the end of the on-duty group;
 * the directory's own order (by last on duty, then name) stands otherwise.
 */
export function onDutyFromBoard(
  directory: FreightFateDriverDirectory,
  board: FreightFatePresenceBoard,
): FreightFateDriverDirectory {
  const live = new Map(board.drivers.map((driver) => [driver.driverId, driver]));
  const listed = new Set(directory.drivers.map((driver) => driver.driverId));
  const rows = [
    ...directory.drivers,
    ...board.drivers.filter((driver) => !listed.has(driver.driverId)),
  ].map((driver): FreightFateDirectoryDriver => {
    const row = {
      driverId: driver.driverId,
      displayName: driver.displayName,
      lastOnDutyAt: "lastOnDutyAt" in driver ? driver.lastOnDutyAt : undefined,
    };
    const on = live.get(driver.driverId);
    return on
      ? { ...row, onDuty: true, activity: on.activity, detail: on.detail, changedAt: on.changedAt }
      : { ...row, onDuty: false };
  });

  return {
    drivers: [...rows.filter((driver) => driver.onDuty), ...rows.filter((driver) => !driver.onDuty)],
    asOf: directory.asOf,
    ...(directory.complete === false ? { complete: false } : {}),
  };
}

export async function getFreightFateDriverDirectorySnapshot() {
  const [directory, board] = await Promise.all([
    freshSnapshot(cachedDriverDirectorySnapshot, getFreightFateLiveDriverDirectory),
    getFreightFatePresenceBoardSnapshot(),
  ]);

  return directory && board ? onDutyFromBoard(directory, board) : directory;
}

/** The game's copy of a public profile: the profile page's sections, trimmed
 * to what a spoken list reads (see `freightFateProfileSummary`), cached for
 * the same minute the drivers list is.
 *
 * Public and unauthenticated like the presence GET, so it gets the same
 * treatment: a player arrowing down the drivers list and opening one profile
 * after another costs the backend one read per driver per minute, not one
 * per Enter. `driverId` is part of the cache key, so pass it normalized --
 * the route does -- or two spellings of one driver are two cache entries.
 *
 * `configured: false` means no backend is wired up at all (the presence
 * board's null), which is a different answer from a profile that is hidden:
 * the first is a 503 the game reads as "could not be reached", the second a
 * 404 it reads as "not public".
 */
async function getFreightFateLiveDriverProfileSummary(driverId: string) {
  const client = getConvexClient();
  const asOf = Date.now();

  if (!client) {
    return { configured: false as const, profile: null, asOf };
  }

  const profile = await client.query(anyApi.freightFate.getDriverProfile, {
    driverId,
    limit: FREIGHT_FATE_PROFILE_SUMMARY_EVENTS,
    // The query's floor; the summary reads recentAchievements, not the page.
    achievementLimit: 1,
    now: asOf,
  });

  return { configured: true as const, profile: freightFateProfileSummary(profile), asOf };
}

const cachedDriverProfileSummary = unstable_cache(
  getFreightFateLiveDriverProfileSummary,
  ["freight-fate-driver-profile-summary"],
  { revalidate: FREIGHT_FATE_PRESENCE_SNAPSHOT_SECONDS },
);

// Guarded like the two lists: a driver's summary is read far less often than
// the board, so its cached copy is usually hours old when the next player
// presses Enter on them, and it said "off duty" about a driver the list just
// showed driving.
export function getFreightFateDriverProfileSummary(driverId: string) {
  return freshSnapshot(
    () => cachedDriverProfileSummary(driverId),
    () => getFreightFateLiveDriverProfileSummary(driverId),
  );
}

export async function getFreightFateDriverProfile(
  driverId: string,
  limit = 20,
  before?: { occurredAt: number; eventId: string },
  achievementBefore?: { sortAt: number; achievementKey: string },
) {
  const client = getConvexClient();

  if (!client) {
    return null;
  }

  return client.query(anyApi.freightFate.getDriverProfile, {
    driverId: normalizeFreightFateDriverId(driverId),
    limit,
    achievementLimit: 20,
    ...(before ? { before } : {}),
    ...(achievementBefore ? { achievementBefore } : {}),
    now: Date.now(),
  });
}

export async function setFreightFateProfileSharing(input: {
  driverId: string;
  driverToken: string;
  enabled: boolean;
}) {
  const client = getConvexClient();
  if (!client) return null;
  return client.mutation(anyApi.freightFate.setProfileSharing, {
    driverId: normalizeFreightFateDriverId(input.driverId),
    driverTokenHash: hashFreightFateToken(input.driverToken),
    enabled: input.enabled,
    now: Date.now(),
  });
}

// Poll spacing the game starts from; it backs off from here on its own.
export const FREIGHT_FATE_ACTIVATION_INTERVAL_S = 3;

// The page the game sends a player to with its code. Every released build
// speaks and opens whatever address this builds, so changing it moves every
// installed game at once. "/connect" is the short address Hearken games speak
// too, a forward to the Connect a game page (next.config.ts). Setting it back
// to "/activate" sends players to Freight Fate's own page again.
export const FREIGHT_FATE_CONNECT_PATH = "/connect";

// Forwards that exist in every language (connectRedirects in next.config.ts)
// but are not pages, so localeHref would leave them in English.
const FORWARDED_IN_EVERY_LANGUAGE = new Set(["/connect"]);

function connectHref(locale: Locale, path: string) {
  if (FORWARDED_IN_EVERY_LANGUAGE.has(path)) {
    return locale === "en" ? path : `/${locale}${path}`;
  }
  return localeHref(locale, path).href;
}

// Freight Fate's own page, which needs no hint about which game is asking.
const FREIGHT_FATE_OWN_PAGE = "/activate";

// The two addresses the game is given. The shared page takes every game's
// codes, so the address the game opens tells it this one is Freight Fate's,
// and the page can offer "Name this computer". A code typed by hand carries
// no hint and needs none.
export function freightFateConnectUris(input: {
  siteOrigin: string;
  locale: Locale;
  formattedCode: string;
  path?: string;
}) {
  const path = input.path ?? FREIGHT_FATE_CONNECT_PATH;
  const verificationUri = `${input.siteOrigin}${connectHref(input.locale, path)}`;
  const query = new URLSearchParams({ code: input.formattedCode });
  if (path !== FREIGHT_FATE_OWN_PAGE) {
    query.set("game", "freight-fate");
  }
  return {
    verification_uri: verificationUri,
    verification_uri_complete: `${verificationUri}?${query.toString()}`,
  };
}

export async function startFreightFateActivation(input: {
  clientKey: string;
  siteOrigin: string;
  // The game's opaque name for the computer connecting. Carried to the device
  // row so that connecting the same PC again replaces its entry instead of
  // spending another slot on the ten-computer list.
  machineKey?: string;
  // A guest connecting an account: its driver id and token, so the guest is
  // retired once the account holds this computer.
  guest?: { driverId: string; driverToken: string };
  // The language of the activation page the game opens; English when absent.
  locale?: Locale;
}) {
  const client = getConvexClient();
  if (!client) {
    return null;
  }
  const started = await client.mutation(anyApi.freightFateActivation.startActivation, {
    clientKey: input.clientKey.slice(0, 64),
    machineKey: input.machineKey,
    ...(input.guest
      ? {
          guestDriverId: normalizeFreightFateDriverId(input.guest.driverId),
          guestTokenHash: hashFreightFateToken(input.guest.driverToken),
        }
      : {}),
    now: Date.now(),
  });
  // Formatted by the same function the /activate page's parser was built
  // against, so the dash the game speaks and the dash the page forgives can
  // never drift apart.
  const formatted = formatUserCode(started.userCode);
  return {
    device_code: started.deviceCode,
    user_code: formatted,
    ...freightFateConnectUris({
      siteOrigin: input.siteOrigin,
      locale: input.locale ?? "en",
      formattedCode: formatted,
    }),
    expires_in: Math.max(0, Math.round((started.expiresAt - Date.now()) / 1000)),
    interval: FREIGHT_FATE_ACTIVATION_INTERVAL_S,
  };
}

export async function pollFreightFateActivation(input: { deviceCode: string }) {
  const client = getConvexClient();
  if (!client) {
    return null;
  }
  // Hashed here, on the server, so the stored value and the polled value are
  // produced by the same helper the game never sees.
  const deviceCodeHash = hashFreightFateToken(input.deviceCode);
  const status = await client.query(anyApi.freightFateActivation.checkActivation, {
    deviceCodeHash,
    now: Date.now(),
  });
  if (status !== "ready") {
    return status === "expired" ? ({ status: "expired" } as const) : ({ status: "pending" } as const);
  }
  const redeemed = await client.mutation(anyApi.freightFateActivation.redeemActivation, {
    deviceCodeHash,
    now: Date.now(),
  });
  // Lost a race with another poll holding the same secret: the row is gone
  // and the token went to that caller. Expired is the honest answer.
  if (!redeemed) {
    return { status: "expired" } as const;
  }
  return {
    status: "ready",
    driverId: redeemed.driverId,
    token: redeemed.token,
    displayName: redeemed.displayName,
  } as const;
}

// Guest drivers (convex/freightFateGuests.ts). The name always comes from
// Hearken's word lists, picked here; a clash with a driver already on the
// board picks again.
const GUEST_NAME_TRIES = 4;

export async function createFreightFateGuest(input: { clientKey: string; machineKey?: string }) {
  const client = getConvexClient();
  if (!client) return null;
  for (let attempt = 0; attempt < GUEST_NAME_TRIES; attempt += 1) {
    const made = await client.mutation(anyApi.freightFateGuests.createGuest, {
      clientKey: input.clientKey.slice(0, 64),
      name: guestName(),
      machineKey: input.machineKey,
      now: Date.now(),
    });
    if (made.ok) {
      return made as { ok: true; driverId: string; token: string; displayName: string };
    }
  }
  return { ok: false as const, code: "name_taken" as const };
}

export async function renameFreightFateGuest(input: { driverId: string; driverToken: string }) {
  const client = getConvexClient();
  if (!client) return null;
  let last: { ok: false; reason: string } = { ok: false, reason: "name_taken" };
  for (let attempt = 0; attempt < GUEST_NAME_TRIES; attempt += 1) {
    const result = await client.mutation(anyApi.freightFateGuests.renameGuest, {
      driverId: normalizeFreightFateDriverId(input.driverId),
      driverTokenHash: hashFreightFateToken(input.driverToken),
      name: guestName(),
      now: Date.now(),
    });
    if (result.ok) return result as { ok: true; displayName: string };
    last = result;
    if (result.reason !== "name_taken") break;
  }
  return last;
}
