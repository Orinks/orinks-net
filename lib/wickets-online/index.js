// Wicket's leaderboards, on Hearken's verified runs (@hearken/online).
//
// Every ranked board is a challenge: everyone plays the same safes, deals
// or dives, from a seed made from a secret and handed out only once its
// day, week or month has begun, so nobody can practise a course before it
// opens. The server replays each posted run with the game's own rules and
// ranks only the score it works out itself.
//
// - Daily boards count each player's first run of the day. Weekly and
//   monthly boards keep each player's best.
// - A game with `round` also ranks its regular rounds on an all-time
//   board, "<game>-best", that keeps each player's best and never resets.
//   A round's seed is handed out as the round starts (`roundSeed`): it
//   carries the hour it was made, is signed with the secret, takes one
//   score, and expires after a day. See ROUNDS below.
// - A holiday mode's board shows only in its season, a new board each
//   year, kept readable once the season ends.
// - Practice and tutorials are never posted, so they have no kinds here.

import { createService, refuse } from "../hearken-online/index.js";

import { GAMES } from "./games.js";
import { periodEnd, periodKey, periodStart } from "./periods.js";
import { recordsBoards } from "./records.js";
import { wicketsSaves } from "./profile.js";
import { ROOM_KINDS } from "./rooms.js";

export { GAMES } from "./games.js";
export { ROOM_KINDS } from "./rooms.js";
export { memoryBoards } from "./boards.js";
export { recordsBoards, memoryRecords, rankOrder } from "./records.js";
export { checkCard, profile, wicketsSaves, MAX_CARD_GAMES, MAX_CARD_SPECIALS } from "./profile.js";
export { periodKey, periodStart, periodEnd, isoWeek, PERIODS } from "./periods.js";

/** How long after a period ends a run begun in it can still be posted. */
export const GRACE_MS = 2 * 3_600_000;
/** The read route that lists the boards open now. */
export const BOARDS = "boards";
/** The read route that hands out every open challenge's seed at once. */
export const SEEDS = "seeds";
/** Entries a board answers with. */
export const TOP = 10;

const encoder = new TextEncoder();

/** Imported HMAC keys by secret: the seeds read signs a hundred or more at once. */
const hmacKeys = new Map();

function hmacKey(secret) {
  let key = hmacKeys.get(secret);
  if (!key) {
    key = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    // A failed import is not kept, so the next call tries again.
    key.catch(() => hmacKeys.delete(secret));
    hmacKeys.set(secret, key);
  }
  return key;
}

/** HMAC-SHA256(secret, text)'s first 8 bytes, as a decimal u64. */
export async function secretSeed(secret, text) {
  const key = await hmacKey(secret);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
  let n = 0n;
  for (let i = 0; i < 8; i++) n = (n << 8n) | BigInt(mac[i]);
  return n.toString();
}

// ROUNDS. A regular round is not the same for everyone, so its seed is
// made fresh for each round and checked, not worked out from the date:
//
//   bits 63..44  the hour it was made, counted from 2026-01-01 UTC
//   bits 43..28  a random number, so seeds made in one hour differ
//   bits 27..0   HMAC(secret, "round:<game>:<hour>:<number>"), cut short
//
// Nobody can make a seed the site did not hand out, nor know one before
// asking, so a lucky round cannot be chosen ahead of time. A seed posts
// once (`boards.claimSeed`) and only within ROUND_LIFE_MS of being made.

/** Hour 0 of a round seed. */
export const ROUND_EPOCH = Date.UTC(2026, 0, 1);
/** How long a round's seed can be posted from, after it was made. */
export const ROUND_LIFE_MS = 24 * 3_600_000;
const HOUR = 3_600_000;
const MAC_BITS = 28n;
const NONCE_BITS = 16n;

async function roundMac(secret, game, hour, nonce) {
  const mac = BigInt(await secretSeed(secret, `round:${game}:${hour}:${nonce}`));
  return mac & ((1n << MAC_BITS) - 1n);
}

/** A new round seed for `game`, made at `ms`, as a decimal string. */
export async function roundSeed(secret, game, ms, nonce = Math.floor(Math.random() * 2 ** 16)) {
  const hour = BigInt(Math.floor((ms - ROUND_EPOCH) / HOUR));
  const n = BigInt(nonce) & ((1n << NONCE_BITS) - 1n);
  const mac = await roundMac(secret, game, hour, n);
  return ((hour << (NONCE_BITS + MAC_BITS)) | (n << MAC_BITS) | mac).toString();
}

/**
 * When `seed` was made, in ms, if this site made it for `game`; null when it
 * did not, or when it is too old to post at `ms`.
 */
export async function roundSeedMade(secret, game, seed, ms) {
  let value;
  try {
    value = BigInt(seed);
  } catch {
    return null;
  }
  if (value < 0n || value >= 1n << 64n) return null;
  const hour = value >> (NONCE_BITS + MAC_BITS);
  const n = (value >> MAC_BITS) & ((1n << NONCE_BITS) - 1n);
  const mac = value & ((1n << MAC_BITS) - 1n);
  if ((await roundMac(secret, game, hour, n)) !== mac) return null;
  const made = ROUND_EPOCH + Number(hour) * HOUR;
  // Made in a whole hour: a seed from the hour's end gets its full day.
  if (made > ms || ms - made > ROUND_LIFE_MS + HOUR) return null;
  return made;
}

/** Every kind a game posts: each period's, its all-time board, and their relaxed boards. */
function entriesOf(id, game) {
  const periods = game.round ? [...game.periods, "best"] : game.periods;
  return periods.flatMap((period) => {
    const base = { kind: `${id}-${period}`, seedKind: `${id}-${period}`, id, game, period };
    const relaxed = Array.isArray(game.relaxed) ? game.relaxed.includes(period) : game.relaxed;
    return relaxed ? [base, { ...base, kind: `${base.kind}-relaxed` }] : [base];
  });
}

/** The key of a game's all-time board: one for good, or one a season. */
function bestKey(game, ms) {
  return game.season ? game.season.key(ms) : "all";
}

/** The kinds a game posts, as of `ms`: none for a holiday out of season. */
export function kindsOf(id, game, ms) {
  if (game.season && !game.season.open(ms)) return [];
  return entriesOf(id, game);
}

function keyOf(game, period, ms) {
  return period === "season" ? game.season.key(ms) : periodKey(period, ms);
}

function startOf(game, period, ms) {
  return period === "season" ? game.season.start(ms) : periodStart(period, ms);
}

function endOf(game, period, ms) {
  return period === "season" ? game.season.end(ms) : periodEnd(period, ms);
}

/**
 * The handlers for every kind, by kind, for `createService` or orinks.net's
 * games registry. The set follows the clock: a holiday's kinds are there
 * only in its season, and outside it the service answers as if they never
 * existed, though the handlers were made once.
 *
 * @param {object} options
 * @param {object} options.boards    Where entries live: `recordsBoards(records)` on orinks.net.
 * @param {string} options.secret    The seed secret, 32 characters or more. Never published.
 * @param {() => number} [options.now]
 * @param {Record<string, object>} [options.games]  `GAMES` by default.
 */
export function wicketsHandlers(options) {
  const { boards, secret, now = () => Date.now(), games = GAMES } = options;
  if (!secret || secret.length < 32) throw new Error("the seed secret must be at least 32 characters");

  function seedFor(kind, key) {
    return secretSeed(secret, `${kind}:${key}`);
  }

  /** The period a run's seed belongs to: this one, or the last within grace. */
  async function periodOfRun(entry, seed, t) {
    const key = keyOf(entry.game, entry.period, t);
    if ((await seedFor(entry.seedKind, key)) === seed) return { key, since: startOf(entry.game, entry.period, t) };
    const begun = startOf(entry.game, entry.period, t);
    if (t - begun < GRACE_MS) {
      const before = keyOf(entry.game, entry.period, begun - 1);
      if ((await seedFor(entry.seedKind, before)) === seed) {
        return { key: before, since: startOf(entry.game, entry.period, begun - 1) };
      }
    }
    return null;
  }

  /** A regular round's handler, for a game's all-time board. */
  function roundHandler(entry) {
    const game = entry.id;
    async function plan() {
      const t = now();
      return { seed: await roundSeed(secret, game, t), key: bestKey(entry.game, t) };
    }
    async function made(seed) {
      const t = now();
      const at = await roundSeedMade(secret, game, seed, t);
      if (at === null) throw refuse("ended", "That round can no longer be posted.");
      return at;
    }
    return {
      start: plan,
      async expect({ run }) {
        await made(run.seed);
        // The round's setup is the game's to choose (a tower, a pace, an
        // unlock), within what its rules allow.
        const context = entry.game.round(run.context);
        if (!context) throw refuse("bad-setup", "That round's setup is not one the game plays.");
        return { rules: entry.game.rules, seed: run.seed, context };
      },
      async accept({ player, verified }) {
        const since = await made(verified.seed);
        // One score a seed, whichever board it lands on.
        if (!(await boards.claimSeed(game, String(verified.seed), player.id))) {
          throw refuse("used", "That round has been posted.");
        }
        const key = bestKey(entry.game, now());
        const board = `${entry.kind}/${key}`;
        const score = Number(entry.game.score(verified.outcome));
        const held = entry.game.burst != null && Number(verified.outcome.burst ?? 0) > entry.game.burst;
        const { counted } = await boards.record(
          board,
          { player: player.id, name: player.name, score, at: now(), since, run: verified.run_id, held },
          "best",
        );
        const { you, of } = await boards.top(board, 0, player.id);
        return { counted, first: false, key, score, rank: you?.rank ?? null, of, held: you?.held ?? held };
      },
      async read({ path, player }) {
        // A round's seed, for a player not online yet, as for challenges.
        if (path[0] === "seed" && path.length === 1) return { ok: true, ...(await plan()) };
        if (path[0] !== "top" || path.length > 2) return undefined;
        const current = bestKey(entry.game, now());
        const key = path[1] ?? current;
        if (!/^[0-9A-Za-z-]{3,16}$/.test(key) || key > current) return undefined;
        const top = await boards.top(`${entry.kind}/${key}`, TOP, player?.id);
        return { key, current: key === current, ...top };
      },
    };
  }

  function handler(entry) {
    if (entry.period === "best") return roundHandler(entry);
    const period = entry.period === "season" ? "daily" : entry.period;
    // What the rules start from: the period, and for a game that varies
    // with the date (`context`), what its challenge key says.
    const contextOf = (key) => (entry.game.context ? entry.game.context(period, key) : { period });
    async function plan() {
      const t = now();
      const key = keyOf(entry.game, entry.period, t);
      return {
        seed: await seedFor(entry.seedKind, key),
        context: contextOf(key),
        key,
        ends: new Date(endOf(entry.game, entry.period, t)).toISOString(),
      };
    }

    return {
      start: plan,
      async expect({ run }) {
        const found = await periodOfRun(entry, run.seed, now());
        if (!found) throw refuse("ended", "That challenge has ended.");
        return { rules: entry.game.rules, seed: run.seed, context: contextOf(found.key) };
      },
      async accept({ player, verified }) {
        const found = await periodOfRun(entry, verified.seed, now());
        if (!found) throw refuse("ended", "That challenge has ended.");
        const { key, since } = found;
        const board = `${entry.kind}/${key}`;
        const score = Number(entry.game.score(verified.outcome));
        const held = entry.game.burst != null && Number(verified.outcome.burst ?? 0) > entry.game.burst;
        const rule = entry.period === "daily" ? "first" : "best";
        const { counted } = await boards.record(
          board,
          { player: player.id, name: player.name, score, at: now(), since, run: verified.run_id, held },
          rule,
        );
        const { you, of } = await boards.top(board, 0, player.id);
        return { counted, first: rule === "first", key, score, rank: you?.rank ?? null, of, held: you?.held ?? held };
      },
      async read({ path, player }) {
        // The current challenge, for a player not online yet: the game plays
        // it ranked, and makes the player a guest only when they post. Anyone
        // can make a guest and start, so this gives nothing new away.
        if (path[0] === "seed" && path.length === 1) return { ok: true, ...(await plan()) };
        if (path[0] !== "top" || path.length > 2) return undefined;
        const t = now();
        const current = keyOf(entry.game, entry.period, t);
        const key = path[1] ?? current;
        // Past boards stay readable; boards still to come do not exist yet.
        if (!/^[0-9A-Za-z-]{4,16}$/.test(key) || key > current) return undefined;
        const top = await boards.top(`${entry.kind}/${key}`, TOP, player?.id);
        return { key, current: key === current, ...top };
      },
    };
  }

  const all = {};
  const seasons = {};
  for (const [id, game] of Object.entries(games)) {
    for (const entry of entriesOf(id, game)) {
      all[entry.kind] = handler(entry);
      seasons[entry.kind] = game.season;
    }
  }
  // Matches between players, played in rooms (src/rooms.js).
  for (const [kind, handler] of Object.entries(ROOM_KINDS)) all[kind] = handler;
  const open = (kind) => Object.hasOwn(all, kind) && (!seasons[kind] || seasons[kind].open(now()));
  // The routes that list, rather than rank.
  const LISTS = new Set([BOARDS, SEEDS]);
  // The boards open now, which the game reads once a launch (GET boards),
  // so a game this site does not rank yet asks it for nothing.
  all[BOARDS] = {
    async read({ path }) {
      if (path.length > 0) return undefined;
      const kinds = Object.keys(all).filter((kind) => !LISTS.has(kind) && !ROOM_KINDS[kind] && open(kind));
      return { boards: kinds.sort() };
    },
    // Nothing is posted to the list itself.
    async expect() {
      throw refuse("bad-kind", "Nothing is posted there.");
    },
    async accept() {
      throw refuse("bad-kind", "Nothing is posted there.");
    },
  };
  // Every open challenge's seed in one answer, which the game reads at
  // launch in place of asking for each board's in turn. Each is what that
  // board's own `seed` read answers, so this gives nothing new away. Round
  // seeds are made one round at a time and are not here, and neither are
  // relaxed boards, which share their board's seed.
  const challenges = Object.fromEntries(
    Object.entries(games).flatMap(([id, game]) =>
      entriesOf(id, game)
        .filter((entry) => entry.period !== "best" && entry.kind === entry.seedKind)
        .map((entry) => [entry.kind, all[entry.kind]]),
    ),
  );
  all[SEEDS] = {
    async read({ path }) {
      if (path.length > 0) return undefined;
      const kinds = Object.keys(challenges).filter(open).sort();
      const plans = await Promise.all(kinds.map((kind) => challenges[kind].start()));
      return { seeds: Object.fromEntries(kinds.map((kind, i) => [kind, plans[i]])) };
    },
    async expect() {
      throw refuse("bad-kind", "Nothing is posted there.");
    },
    async accept() {
      throw refuse("bad-kind", "Nothing is posted there.");
    },
  };
  // The service looks kinds up with Object.hasOwn and Object.keys, which
  // both ask for a property's descriptor: out of season there is none.
  return new Proxy(all, {
    has: (target, kind) => open(kind),
    getOwnPropertyDescriptor: (target, kind) =>
      open(kind) ? Object.getOwnPropertyDescriptor(target, kind) : undefined,
    get: (target, kind) => (open(kind) ? target[kind] : undefined),
  });
}

/** Moves a guest's entries to the account it connected to (`onLink`). */
export function linkGuest(boards) {
  return async ({ guest, player }) => {
    if (player) await boards.move(guest, player.id, player.name);
  };
}

/**
 * Wicket's entry for orinks.net's games registry (`GAMES` in
 * lib/games/registry.ts there): boards on the site's records store, seeds
 * from `WICKETS_SEED_SECRET`.
 */
export function wicketsGame({ secret, now, games } = {}) {
  return {
    id: "wickets",
    title: "Wicket's",
    // Read when the service is built, not when the registry loads. Without
    // the secret this throws, and the site answers that games are unavailable.
    handlers: (records) =>
      wicketsHandlers({
        boards: recordsBoards(records),
        secret: secret ?? globalThis.process?.env?.WICKETS_SEED_SECRET,
        now,
        games,
      }),
    // Cloud saves: the records file, sealed, and the card for the player's page.
    saves: (records, store) => wicketsSaves({ store, records, now }),
    // A guest's new name and its move to an account follow it onto the boards.
    guests: (records) => {
      const boards = recordsBoards(records);
      return { renamed: (player, name) => boards.rename(player.id, name), linked: linkGuest(boards) };
    },
  };
}

/**
 * The whole service on its own, for tests and the dev server: the handlers
 * on `createService`, with guests renamed and moved on the boards.
 *
 * @param {object} options  `createService`'s, with `boards`, `secret`, `now` and `games` as above.
 */
export function wicketsService(options) {
  const { boards, basePath = "/api/games/wickets" } = options;
  // A guest's new name follows it onto the boards.
  const accounts = Object.create(options.accounts);
  accounts.renameGuest = async (player) => {
    const name = await options.accounts.renameGuest(player);
    if (name) await boards.rename(player.id, name);
    return name;
  };
  return createService({
    ...options,
    accounts,
    basePath,
    handlers: wicketsHandlers(options),
    onLink: linkGuest(boards),
  });
}
