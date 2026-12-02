// Accounts, run claims and stored records for Hearken games' verified runs.
//
// A Hearken game sends a run (seed plus inputs) to /api/games/<game>/; the
// Next route replays it with the game's own rules and hands the computed
// outcome to that game's handler (lib/games/). This module is the storage
// behind that route, game-agnostic: players, the tokens their games hold,
// connect codes, run claims, and a small record store handlers keep their
// results in (best times, boards, ghosts, whatever a game wants).
//
// Everything a verified result depends on is gated by GAMES_SERVER_SECRET,
// set on both the Convex deployment and Vercel: these functions are public
// Convex functions, and without the gate anyone could write a record the
// replay never checked. Only claimActivation (the browser, signed in with
// Clerk) and getMyGamesPlayer are callable without it.
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { consumeFreightFateWrite } from "./freightFateRateLimit";
import { formatUserCode, mintUserCode, normalizeUserCode } from "./freightFateActivation";
import { sameText } from "./freightFateReview";
import { screenDisplayName } from "./moderation";
import { purgeGamesSaves } from "./gamesSaves";

export const GAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
export const CONNECT_TTL_MS = 10 * 60_000;
// Once a code is entered, only the game holding the device code can collect
// it; a short window from then, as Freight Fate's activation does.
export const CONNECT_COLLECTION_MS = 2 * 60_000;
export const CONNECT_CLAIM_LIMIT = 10;
// Each connect mints a token. Past this many for one game, the oldest is
// dropped: a player reinstalling every week should not pile up tokens.
export const MAX_TOKENS_PER_GAME = 10;
export const MAX_RECORD_BYTES = 8 * 1024;
// A reply too long to keep is answered in full once and as null on a repeat.
export const MAX_REPLY_BYTES = 64 * 1024;
// The most records countAbove reads: past this, a rank reads as "1000 or more".
export const MAX_COUNTED = 1000;
const SWEEP_BATCH = 200;

function serverSecret() {
  const secret = process.env.GAMES_SERVER_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

/** Refuses a caller that is not the site's own server. */
export function requireServer(secret: string) {
  const expected = serverSecret();
  if (!expected || !sameText(secret, expected)) {
    throw new ConvexError({ code: "forbidden" as const });
  }
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number) {
  const out = new Uint8Array(bytes);
  crypto.getRandomValues(out);
  return toHex(out);
}

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(new Uint8Array(digest));
}

export function checkGame(game: string) {
  if (!GAME_PATTERN.test(game)) {
    throw new ConvexError({ code: "bad_game" as const });
  }
}

export function normalizePlayerName(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 48);
}

async function playerBySubject(ctx: QueryCtx, authSubject: string) {
  return ctx.db
    .query("gamesPlayers")
    .withIndex("by_auth_subject", (q) => q.eq("authSubject", authSubject))
    .unique();
}

async function nameTaken(ctx: QueryCtx, name: string, exceptSubject: string) {
  const key = name.toLowerCase();
  const rows = await ctx.db
    .query("gamesPlayers")
    .withIndex("by_name_key", (q) => q.eq("nameKey", key))
    .collect();
  return rows.some((row) => row.authSubject !== exceptSubject);
}

async function guestById(ctx: QueryCtx, playerId: string) {
  return ctx.db
    .query("gamesGuests")
    .withIndex("by_player_id", (q) => q.eq("playerId", playerId))
    .unique();
}

async function issueToken(ctx: MutationCtx, game: string, playerId: string, now: number) {
  const tokens = await ctx.db
    .query("gamesTokens")
    .withIndex("by_player_game", (q) => q.eq("playerId", playerId).eq("game", game))
    .collect();
  tokens.sort((a, b) => a.createdAt - b.createdAt);
  for (const old of tokens.slice(0, Math.max(0, tokens.length - MAX_TOKENS_PER_GAME + 1))) {
    await ctx.db.delete(old._id);
  }
  const token = randomHex(32);
  await ctx.db.insert("gamesTokens", { tokenHash: await sha256Hex(token), game, playerId, createdAt: now });
  return token;
}

// The shape of a server-picked guest name, as names.js makes them.
const GUEST_NAME = /^[A-Z][a-z]+ [A-Z][a-z]+ [1-9][0-9]?$/;

// ---- Rate limits -------------------------------------------------------

export const consumeRateLimit = mutation({
  args: {
    secret: v.string(),
    key: v.string(),
    limit: v.number(),
    now: v.number(),
    // The stretch the limit counts over, a minute by default; the
    // problem-report relay counts over a day.
    windowMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    return consumeFreightFateWrite(ctx, {
      scope: "games",
      driverId: args.key.slice(0, 160),
      now: args.now,
      limit: Math.max(1, Math.floor(args.limit)),
      ...(args.windowMs ? { windowMs: args.windowMs } : {}),
    });
  },
});

// ---- Players and tokens ------------------------------------------------

/** The player a game's token belongs to, for that game only. */
export const playerForToken = query({
  // The route sends the token's hash, never the token (lib/games/stores.ts).
  args: { secret: v.string(), game: v.string(), tokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    const row = await ctx.db
      .query("gamesTokens")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", args.tokenHash))
      .unique();
    if (!row || row.game !== args.game) {
      return null;
    }
    const player = await ctx.db
      .query("gamesPlayers")
      .withIndex("by_player_id", (q) => q.eq("playerId", row.playerId))
      .unique();
    if (player) {
      return player.testerGames?.includes(args.game)
        ? { id: player.playerId, name: player.displayName, tester: true }
        : { id: player.playerId, name: player.displayName };
    }
    const guest = await guestById(ctx, row.playerId);
    if (guest && guest.game === args.game) {
      return { id: guest.playerId, name: guest.displayName, guest: true };
    }
    return null;
  },
});

/** The signed-in account's player, for the connect page and the player page. */
export const getMyGamesPlayer = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const player = await playerBySubject(ctx, identity.subject);
    return player
      ? {
          displayName: player.displayName,
          profileHidden: player.profileHidden === true,
          testerGames: player.testerGames ?? [],
        }
      : null;
  },
});

/** Hides or shows the signed-in player's public player page. */
export const setProfileHidden = mutation({
  args: { hidden: v.boolean() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { ok: false as const };
    }
    const player = await playerBySubject(ctx, identity.subject);
    if (!player) {
      return { ok: false as const };
    }
    await ctx.db.patch(player._id, { profileHidden: args.hidden });
    return { ok: true as const, hidden: args.hidden };
  },
});

/**
 * An account's player by name, for its public page, and whether they hid
 * it: null for no such player. Guests have no page.
 */
export const playerForPage = query({
  args: { secret: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const key = normalizePlayerName(args.name).toLowerCase();
    if (!key) return null;
    const player = await ctx.db
      .query("gamesPlayers")
      .withIndex("by_name_key", (q) => q.eq("nameKey", key))
      .first();
    if (!player) return null;
    return { playerId: player.playerId, name: player.displayName, hidden: player.profileHidden === true };
  },
});

// ---- Connecting a game -------------------------------------------------

export const startActivation = mutation({
  // `guestId`: a guest connecting an account, so its results can follow it.
  args: { secret: v.string(), game: v.string(), now: v.number(), guestId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    let userCode = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = mintUserCode();
      const clash = await ctx.db
        .query("gamesActivations")
        .withIndex("by_user_code", (q) => q.eq("userCode", candidate))
        .unique();
      if (!clash) {
        userCode = candidate;
        break;
      }
    }
    if (!userCode) {
      throw new ConvexError({ code: "unavailable" as const });
    }
    const deviceCode = randomHex(32);
    await ctx.db.insert("gamesActivations", {
      game: args.game,
      deviceCodeHash: await sha256Hex(deviceCode),
      userCode,
      status: "pending",
      guestId: args.guestId,
      createdAt: args.now,
      expiresAt: args.now + CONNECT_TTL_MS,
    });
    return {
      deviceCode,
      userCode: formatUserCode(userCode),
      expiresIn: Math.round(CONNECT_TTL_MS / 1000),
    };
  },
});

/**
 * The game's poll. Mints the token on the one poll that finds the code
 * entered, and deletes the row in the same transaction, so a token is
 * handed out once and never stored except as its hash.
 */
export const pollActivation = mutation({
  // The device code's hash, as with tokens.
  args: { secret: v.string(), game: v.string(), deviceCodeHash: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const row = await ctx.db
      .query("gamesActivations")
      .withIndex("by_device_code", (q) => q.eq("deviceCodeHash", args.deviceCodeHash))
      .unique();
    if (!row || row.game !== args.game || row.expiresAt <= args.now) {
      return { status: "expired" as const };
    }
    if (row.status !== "claimed" || !row.playerId) {
      return { status: "pending" as const };
    }
    const player = await ctx.db
      .query("gamesPlayers")
      .withIndex("by_player_id", (q) => q.eq("playerId", row.playerId!))
      .unique();
    await ctx.db.delete(row._id);
    if (!player) {
      return { status: "expired" as const };
    }
    const token = await issueToken(ctx, args.game, player.playerId, args.now);
    // A guest who connected an account becomes it: its tokens stop working
    // and the route moves its results (onLink).
    const guest = row.guestId ? await guestById(ctx, row.guestId) : null;
    if (guest && guest.game === args.game) {
      const old = await ctx.db
        .query("gamesTokens")
        .withIndex("by_player_game", (q) => q.eq("playerId", guest.playerId).eq("game", args.game))
        .collect();
      for (const t of old) await ctx.db.delete(t._id);
      await ctx.db.delete(guest._id);
      return { status: "ready" as const, token, name: player.displayName, linked: guest.playerId };
    }
    return { status: "ready" as const, token, name: player.displayName };
  },
});

/**
 * The connect page: a signed-in player entered the code a game spoke.
 * Creates the account's player on first use, from the name given.
 * Validation runs before any write; failures are returned, not thrown, so
 * the rate limiter's count is kept.
 */
export const claimActivation = mutation({
  args: { userCode: v.string(), displayName: v.optional(v.string()) },
  handler: async (ctx, args) => {
    // The server's clock, never the browser's: a caller choosing `now` could
    // claim an expired code or spend tomorrow's rate limit today. Date.now()
    // is fixed for the length of a mutation.
    const now = Date.now();
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { ok: false as const, code: "not_signed_in" as const };
    }
    const player = await playerBySubject(ctx, identity.subject);
    if (!player && !args.displayName) {
      return { ok: false as const, code: "no_player" as const };
    }
    const allowed = await consumeFreightFateWrite(ctx, {
      scope: "games_claim",
      driverId: identity.subject,
      now: now,
      limit: CONNECT_CLAIM_LIMIT,
    });
    if (!allowed) {
      return { ok: false as const, code: "rate_limited" as const };
    }
    const code = normalizeUserCode(args.userCode);
    const row = code
      ? await ctx.db
          .query("gamesActivations")
          .withIndex("by_user_code", (q) => q.eq("userCode", code))
          .unique()
      : null;
    if (!row || row.status !== "pending" || row.expiresAt <= now) {
      return { ok: false as const, code: "unknown_code" as const };
    }
    let playerId = player?.playerId;
    if (!player) {
      const name = normalizePlayerName(args.displayName!);
      const verdict = screenDisplayName(name);
      if (name.length < 3 || !verdict.ok) {
        return {
          ok: false as const,
          code: "name_rejected" as const,
          reason: verdict.ok ? ("needs_letters" as const) : verdict.reason,
        };
      }
      if (await nameTaken(ctx, name, identity.subject)) {
        return { ok: false as const, code: "name_taken" as const };
      }
      playerId = `p_${randomHex(8)}`;
      await ctx.db.insert("gamesPlayers", {
        playerId,
        authSubject: identity.subject,
        displayName: name,
        nameKey: name.toLowerCase(),
        createdAt: now,
      });
    }
    await ctx.db.patch(row._id, {
      status: "claimed",
      playerId,
      expiresAt: Math.min(
        now + CONNECT_COLLECTION_MS,
        row.createdAt + CONNECT_TTL_MS + CONNECT_COLLECTION_MS,
      ),
    });
    return { ok: true as const, game: row.game };
  },
});

// ---- Guests --------------------------------------------------------------

/** A new guest for one game, under the name the route picked. */
export const createGuest = mutation({
  args: { secret: v.string(), game: v.string(), name: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    if (!GUEST_NAME.test(args.name)) {
      throw new ConvexError({ code: "bad_name" as const });
    }
    const playerId = `g_${randomHex(8)}`;
    await ctx.db.insert("gamesGuests", { playerId, game: args.game, displayName: args.name, createdAt: args.now });
    const token = await issueToken(ctx, args.game, playerId, args.now);
    return { token, playerId };
  },
});

/** Another name for a guest. Answers false for anyone who is not one. */
export const renameGuest = mutation({
  args: { secret: v.string(), game: v.string(), playerId: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    if (!GUEST_NAME.test(args.name)) {
      throw new ConvexError({ code: "bad_name" as const });
    }
    const guest = await guestById(ctx, args.playerId);
    if (!guest || guest.game !== args.game) return false;
    await ctx.db.patch(guest._id, { displayName: args.name });
    return true;
  },
});

// ---- Run claims ----------------------------------------------------------

/**
 * Claims a run before any work, so a repeat is answered from what was
 * stored and two copies sent at once cannot both count. A Convex mutation
 * is a serializable transaction, which makes the claim atomic. A claim
 * with no reply after `staleMs` (a request that died partway) may be taken
 * again.
 */
export const claimRun = mutation({
  args: {
    secret: v.string(),
    game: v.string(),
    key: v.string(),
    playerId: v.string(),
    kind: v.string(),
    staleMs: v.number(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    const existing = await ctx.db
      .query("gamesRuns")
      .withIndex("by_game_key", (q) => q.eq("game", args.game).eq("key", args.key))
      .unique();
    if (existing && (existing.done || args.now - existing.claimedAt < args.staleMs)) {
      return {
        claimed: false as const,
        existing: existing.done
          ? { player: existing.playerId, replyJson: existing.replyJson ?? "null" }
          : { player: existing.playerId },
      };
    }
    const nonce = randomHex(8);
    if (existing) {
      await ctx.db.patch(existing._id, { playerId: args.playerId, claimedAt: args.now, nonce });
    } else {
      await ctx.db.insert("gamesRuns", {
        game: args.game,
        key: args.key,
        playerId: args.playerId,
        kind: args.kind,
        claimedAt: args.now,
        nonce,
        done: false,
      });
    }
    return { claimed: true as const, nonce };
  },
});

async function ownClaim(ctx: MutationCtx, game: string, key: string, nonce: string) {
  const row = await ctx.db
    .query("gamesRuns")
    .withIndex("by_game_key", (q) => q.eq("game", game).eq("key", key))
    .unique();
  return row && row.nonce === nonce && !row.done ? row : null;
}

export const completeRun = mutation({
  args: {
    secret: v.string(),
    game: v.string(),
    key: v.string(),
    nonce: v.string(),
    // The handler's reply as JSON text, so any JSON a handler returns can
    // be kept, including keys Convex refuses in a document.
    replyJson: v.string(),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const row = await ownClaim(ctx, args.game, args.key, args.nonce);
    if (row) {
      const replyJson = args.replyJson.length <= MAX_REPLY_BYTES ? args.replyJson : "null";
      await ctx.db.patch(row._id, { done: true, replyJson });
    }
  },
});

export const releaseRun = mutation({
  args: { secret: v.string(), game: v.string(), key: v.string(), nonce: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const row = await ownClaim(ctx, args.game, args.key, args.nonce);
    if (row) {
      await ctx.db.delete(row._id);
    }
  },
});

// ---- Records a game's handler keeps ------------------------------------
//
// A record is a JSON value under (game, collection, key), with an optional
// number to order a collection by: a best score, a fastest time, a date.
// What a collection means is the handler's business.

function checkRecord(collection: string, key: string, value: unknown) {
  if (!/^[a-z0-9][a-z0-9:_-]{0,63}$/.test(collection) || key.length === 0 || key.length > 128) {
    throw new ConvexError({ code: "bad_record" as const });
  }
  if (JSON.stringify(value ?? null).length > MAX_RECORD_BYTES) {
    throw new ConvexError({ code: "record_too_large" as const });
  }
}

export const getRecord = query({
  args: { secret: v.string(), game: v.string(), collection: v.string(), key: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const row = await ctx.db
      .query("gamesRecords")
      .withIndex("by_key", (q) =>
        q.eq("game", args.game).eq("collection", args.collection).eq("key", args.key),
      )
      .unique();
    return row ? { key: row.key, playerId: row.playerId ?? null, order: row.order ?? null, value: row.value } : null;
  },
});

export const putRecord = mutation({
  args: {
    secret: v.string(),
    game: v.string(),
    collection: v.string(),
    key: v.string(),
    playerId: v.optional(v.string()),
    order: v.optional(v.number()),
    value: v.any(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    checkRecord(args.collection, args.key, args.value);
    const row = await ctx.db
      .query("gamesRecords")
      .withIndex("by_key", (q) =>
        q.eq("game", args.game).eq("collection", args.collection).eq("key", args.key),
      )
      .unique();
    const fields = {
      playerId: args.playerId,
      order: args.order,
      value: args.value ?? null,
      updatedAt: args.now,
    };
    if (row) {
      await ctx.db.patch(row._id, fields);
    } else {
      await ctx.db.insert("gamesRecords", {
        game: args.game,
        collection: args.collection,
        key: args.key,
        ...fields,
      });
    }
  },
});

/**
 * Writes a record only if its order beats the one stored (higher, or lower
 * with `ascending`), in one transaction, so two runs arriving together
 * cannot leave the worse one. Answers whether it was written.
 */
export const putBest = mutation({
  args: {
    secret: v.string(),
    game: v.string(),
    collection: v.string(),
    key: v.string(),
    playerId: v.optional(v.string()),
    order: v.number(),
    ascending: v.optional(v.boolean()),
    value: v.any(),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    checkGame(args.game);
    checkRecord(args.collection, args.key, args.value);
    const row = await ctx.db
      .query("gamesRecords")
      .withIndex("by_key", (q) =>
        q.eq("game", args.game).eq("collection", args.collection).eq("key", args.key),
      )
      .unique();
    const fields = { playerId: args.playerId, order: args.order, value: args.value ?? null, updatedAt: args.now };
    if (row) {
      const stored = row.order;
      const better = stored === undefined || (args.ascending ? args.order < stored : args.order > stored);
      if (!better) return false;
      await ctx.db.patch(row._id, fields);
    } else {
      await ctx.db.insert("gamesRecords", { game: args.game, collection: args.collection, key: args.key, ...fields });
    }
    return true;
  },
});

/** A collection's records by their order, highest first unless asked. */
export const listRecords = query({
  args: {
    secret: v.string(),
    game: v.string(),
    collection: v.string(),
    limit: v.number(),
    ascending: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const rows = await ctx.db
      .query("gamesRecords")
      .withIndex("by_order", (q) => q.eq("game", args.game).eq("collection", args.collection))
      .order(args.ascending ? "asc" : "desc")
      .take(Math.min(Math.max(1, Math.floor(args.limit)), 100));
    return rows.map((row) => ({
      key: row.key,
      playerId: row.playerId ?? null,
      order: row.order ?? null,
      value: row.value,
    }));
  },
});

/** How many records in a collection order above `order`: a rank, less one. */
export const countAbove = query({
  args: {
    secret: v.string(),
    game: v.string(),
    collection: v.string(),
    order: v.number(),
    ascending: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    requireServer(args.secret);
    const rows = await ctx.db
      .query("gamesRecords")
      .withIndex("by_order", (q) => {
        const scoped = q.eq("game", args.game).eq("collection", args.collection);
        return args.ascending ? scoped.lt("order", args.order) : scoped.gt("order", args.order);
      })
      .take(MAX_COUNTED);
    return rows.length;
  },
});

// ---- Housekeeping --------------------------------------------------------

export const sweepExpiredActivations = internalMutation({
  args: { now: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const expired = await ctx.db
      .query("gamesActivations")
      .withIndex("by_expires_at", (q) => q.lte("expiresAt", now))
      .take(SWEEP_BATCH);
    for (const row of expired) {
      await ctx.db.delete(row._id);
    }
    // A full batch means more are waiting: carry on now, not in an hour.
    if (expired.length === SWEEP_BATCH) {
      await ctx.scheduler.runAfter(0, internal.games.sweepExpiredActivations, { now });
    }
    return { deleted: expired.length };
  },
});

/** Everything kept for one account's player, for account deletion. */
export async function purgeGamesPlayer(ctx: MutationCtx, authSubject: string) {
  const player = await playerBySubject(ctx, authSubject);
  if (!player) {
    return 0;
  }
  const owned = await Promise.all([
    ctx.db.query("gamesTokens").withIndex("by_player_game", (q) => q.eq("playerId", player.playerId)).collect(),
    ctx.db.query("gamesRecords").withIndex("by_player", (q) => q.eq("playerId", player.playerId)).collect(),
  ]);
  let deleted = 0;
  for (const rows of owned) {
    for (const row of rows) {
      await ctx.db.delete(row._id);
      deleted += 1;
    }
  }
  deleted += await purgeGamesSaves(ctx, player.playerId);
  // Run claims stay, so a copied run still reads as already sent; the
  // player id they keep no longer leads to anyone.
  await ctx.db.delete(player._id);
  return deleted + 1;
}

// ---- Testers -------------------------------------------------------------
//
// A tester sees a game's unreleased content early: the game reads
// /api/games/<game>/tester once connected (lib/games/service.ts). The owner
// flags players on the testers page (/games/testers, adminSetTester below);
// the "Game testers" workflow and the Convex dashboard run the internal
// ones, e.g.
//
//   npx convex run games:setTester '{"name":"Orinks","game":"wickets"}'

type TesterChange = { ok: true; name: string; game: string; tester: boolean } | { ok: false; code: "no_player" };

async function changeTester(ctx: MutationCtx, name: string, game: string, tester: boolean): Promise<TesterChange> {
  checkGame(game);
  const key = normalizePlayerName(name).toLowerCase();
  const player = await ctx.db
    .query("gamesPlayers")
    .withIndex("by_name_key", (q) => q.eq("nameKey", key))
    .first();
  if (!player) {
    return { ok: false, code: "no_player" };
  }
  const others = (player.testerGames ?? []).filter((g) => g !== game);
  await ctx.db.patch(player._id, { testerGames: tester ? [...others, game] : others });
  return { ok: true, name: player.displayName, game, tester };
}

async function testersOf(ctx: QueryCtx, game: string) {
  checkGame(game);
  const players = await ctx.db.query("gamesPlayers").collect();
  return players
    .filter((p) => p.testerGames?.includes(game))
    .map((p) => p.displayName)
    .sort((a, b) => a.localeCompare(b));
}

/** Makes the player with this orinks.net name a tester of `game`, or not. */
export const setTester = internalMutation({
  args: { name: v.string(), game: v.string(), tester: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const done = await changeTester(ctx, args.name, args.game, args.tester ?? true);
    if (!done.ok) {
      throw new ConvexError({
        code: "no_player" as const,
        message: `Nobody is called "${args.name}". They connect a game once to get a name.`,
      });
    }
    return { name: done.name, game: done.game, tester: done.tester };
  },
});

/** The names of everyone testing `game`. */
export const listTesters = internalQuery({
  args: { game: v.string() },
  handler: async (ctx, args) => testersOf(ctx, args.game),
});

// The testers page (/games/testers) is for the site's owner: the signed-in
// account's verified email must be one of GAMES_ADMIN_EMAILS (comma
// separated), or the site's contact address when that is unset.
const OWNER_EMAIL = "orin8722@gmail.com";

export function isGamesAdmin(identity: { email?: string; emailVerified?: boolean } | null) {
  if (!identity?.email || identity.emailVerified === false) return false;
  const admins = (process.env.GAMES_ADMIN_EMAILS || OWNER_EMAIL)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(identity.email.toLowerCase());
}

/** The testers page's list: null for anyone who may not see it. */
export const adminListTesters = query({
  args: { game: v.string() },
  handler: async (ctx, args) => {
    if (!isGamesAdmin(await ctx.auth.getUserIdentity())) return null;
    return testersOf(ctx, args.game);
  },
});

/** Adds or removes a tester from the testers page. */
export const adminSetTester = mutation({
  args: { name: v.string(), game: v.string(), tester: v.boolean() },
  handler: async (ctx, args): Promise<TesterChange | { ok: false; code: "forbidden" }> => {
    if (!isGamesAdmin(await ctx.auth.getUserIdentity())) return { ok: false, code: "forbidden" };
    return changeTester(ctx, args.name, args.game, args.tester);
  },
});
