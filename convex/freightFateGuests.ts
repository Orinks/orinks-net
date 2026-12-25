// Guest drivers: playing Freight Fate online with no orinks.net account.
//
// A guest is an ordinary freightFateDrivers row with `guest: true` and no
// authSubject, signed in by an ordinary device token. Everything the game
// already does with a token for the board (presence, Profile sharing as the
// consent switch) works for it unchanged. What differs:
//
// - The name is never typed. The route picks it from Hearken's word lists
//   (lib/hearken-online/names.js), like "Copper Fox 12", and this module only
//   accepts names of that shape. A guest can ask for another one.
// - The drivers board only. Profiles, the road journal, achievements and
//   cloud backups need an account (owner ruling, 2026-11-07), so those calls
//   answer account_required, the directory skips guests, and the board marks
//   them so the site does not link a profile.
//
// Connecting an account from the game proves the guest with its token when
// it asks for a code. Claiming that code adopts the guest row when the
// account has no driver yet; when it has one, redeeming deletes the guest
// (retireGuest).

import { ConvexError, v } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { purgePaperDriver } from "./freightFatePaper";
import { purgeDispatchForDriver } from "./freightFateDispatch";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { consumeFreightFateWrite } from "./freightFateRateLimit";
import { acceptDriverToken, displayNameTaken, mintDeviceTokenRow } from "./freightFate";

// The shape of a word-list guest name, as lib/hearken-online/names.js makes
// them. The route checks the words themselves with isGuestName.
export const GUEST_NAME = /^[A-Z][a-z]+ [A-Z][a-z]+ [1-9][0-9]?$/;

// New guests one address may make in a minute, and site-wide. A player makes
// one; the site-wide cap bounds what a script spread over many addresses can
// add to the drivers table.
export const GUEST_CREATE_LIMIT = 3;
export const GUEST_CREATE_GLOBAL_LIMIT = 30;
export const GUEST_RENAME_LIMIT = 6;

function toHex(bytes: Uint8Array) {
  let out = "";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

// Not derived from the name, so a new name never leaves the old one in the
// profile address.
function guestDriverId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `guest-${toHex(bytes)}`;
}

export async function guestDriver(ctx: QueryCtx, driverId: string) {
  const driver = await ctx.db
    .query("freightFateDrivers")
    .withIndex("by_driver_id", (q) => q.eq("driverId", driverId))
    .unique();
  return driver && driver.guest === true && driver.authSubject === undefined ? driver : null;
}

/** The guest a game proved with its token, or null. Never throws. */
export async function provenGuest(ctx: QueryCtx, driverId: string, tokenHash: string) {
  const guest = await guestDriver(ctx, driverId);
  if (!guest) return null;
  return (await acceptDriverToken(ctx, guest, tokenHash)).accepted ? guest : null;
}

export const createGuest = mutation({
  args: {
    clientKey: v.string(),
    name: v.string(),
    machineKey: v.optional(v.string()),
    now: v.number(),
  },
  handler: async (ctx, args) => {
    if (!GUEST_NAME.test(args.name)) {
      throw new ConvexError({ code: "bad_name" as const });
    }
    const allowed =
      (await consumeFreightFateWrite(ctx, {
        scope: "guest_create",
        driverId: args.clientKey.slice(0, 64),
        now: args.now,
        limit: GUEST_CREATE_LIMIT,
      })) &&
      (await consumeFreightFateWrite(ctx, {
        scope: "guest_create",
        driverId: "*",
        now: args.now,
        limit: GUEST_CREATE_GLOBAL_LIMIT,
      }));
    if (!allowed) {
      throw new ConvexError({ code: "rate_limited" as const });
    }
    // The route picks another name and tries again.
    if (await displayNameTaken(ctx, args.name, "")) {
      return { ok: false as const, code: "name_taken" as const };
    }
    const driverId = guestDriverId();
    await ctx.db.insert("freightFateDrivers", {
      driverId,
      displayName: args.name,
      guest: true,
      // Nothing is public until the game turns Profile sharing on, the same
      // consent step an account driver takes (setProfileSharing).
      visibility: "private",
      createdAt: args.now,
      updatedAt: args.now,
    });
    const token = await mintDeviceTokenRow(ctx, driverId, undefined, args.now, args.machineKey);
    return { ok: true as const, driverId, token, displayName: args.name };
  },
});

export const renameGuest = mutation({
  args: { driverId: v.string(), driverTokenHash: v.string(), name: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    if (!GUEST_NAME.test(args.name)) {
      throw new ConvexError({ code: "bad_name" as const });
    }
    const driver = await ctx.db
      .query("freightFateDrivers")
      .withIndex("by_driver_id", (q) => q.eq("driverId", args.driverId))
      .unique();
    if (!driver) return { ok: false as const, reason: "driver_not_found" as const };
    const allowed = await consumeFreightFateWrite(ctx, {
      scope: "guest_rename",
      driverId: args.driverId,
      now: args.now,
      limit: GUEST_RENAME_LIMIT,
    });
    if (!allowed) return { ok: false as const, reason: "rate_limited" as const };
    if (!(await acceptDriverToken(ctx, driver, args.driverTokenHash)).accepted) {
      return { ok: false as const, reason: "unauthorized" as const };
    }
    if (driver.guest !== true || driver.authSubject !== undefined) {
      return { ok: false as const, reason: "not_a_guest" as const };
    }
    if (await displayNameTaken(ctx, args.name, "")) {
      return { ok: false as const, reason: "name_taken" as const };
    }
    await ctx.db.patch(driver._id, { displayName: args.name, updatedAt: args.now });
    // The live board reads the name from the presence row, so it changes
    // there now rather than on the next status change.
    const presence = await ctx.db
      .query("freightFatePresence")
      .withIndex("by_driver_id", (q) => q.eq("driverId", args.driverId))
      .unique();
    if (presence) await ctx.db.patch(presence._id, { displayName: args.name });
    return { ok: true as const, displayName: args.name };
  },
});

/**
 * Delete a guest whose computer has just connected an account that already
 * had a driver. A guest has nothing to carry over (no profile, journal,
 * achievements or backups), so its computers, presence and counters go with
 * it; the computer that connected now holds the account's token.
 */
export async function retireGuest(ctx: MutationCtx, guestId: string, accountDriverId: string) {
  const guest = await guestDriver(ctx, guestId);
  if (!guest || guestId === accountDriverId) return false;
  const leftovers = await Promise.all([
    ctx.db.query("freightFateDeviceTokens").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFatePresence").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFatePresenceBeats").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
  ]);
  for (const row of leftovers.flat()) await ctx.db.delete(row._id);
  await ctx.db.delete(guest._id);
  return true;
}

// -- unused guests ------------------------------------------------------------------

// A guest driver nobody has used for this long is deleted, with its tokens,
// board status and other rows. Using it means any call the game makes with
// its token, a rename, or time on the drivers board.
export const GUEST_UNUSED_MS = 90 * 24 * 60 * 60 * 1000;
const GUEST_SCAN_PAGE = 200;

/** The latest sign of use on a guest, from its own row and its computers and board clock. */
async function guestLastUsed(ctx: QueryCtx, guest: Doc<"freightFateDrivers">) {
  let last = Math.max(guest.createdAt, guest.updatedAt, guest.lastOnDutyAt ?? 0);
  const devices = await ctx.db
    .query("freightFateDeviceTokens")
    .withIndex("by_driver_id", (q) => q.eq("driverId", guest.driverId))
    .collect();
  for (const device of devices) last = Math.max(last, device.createdAt, device.lastUsedAt ?? 0);
  const beats = await ctx.db
    .query("freightFatePresenceBeats")
    .withIndex("by_driver_id", (q) => q.eq("driverId", guest.driverId))
    .collect();
  for (const beat of beats) last = Math.max(last, beat.updatedAt);
  return last;
}

/**
 * Deletes one unused guest and everything keyed to it. Station suggestions it
 * made stay, so the same stream is not suggested again, but lose its driver
 * ID. Never touches a driver with an account.
 */
async function deleteUnusedGuest(ctx: MutationCtx, guest: Doc<"freightFateDrivers">, now: number) {
  const guestId = guest.driverId;
  await purgeDispatchForDriver(ctx, guestId, now);
  await purgePaperDriver(ctx, guestId);
  const suggestions = await ctx.db
    .query("freightFateStationSuggestions")
    .withIndex("by_driver_created", (q) => q.eq("driverId", guestId))
    .collect();
  for (const row of suggestions) {
    // Still waiting for review: nothing decided yet, so it goes with the guest.
    if (row.status === "pending") await ctx.db.delete(row._id);
    else await ctx.db.patch(row._id, { driverId: undefined });
  }
  const owned = await Promise.all([
    ctx.db.query("freightFateDeviceTokens").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFatePresence").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFatePresenceBeats").withIndex("by_driver_id", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateSaves").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateSaveContent").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateRejectedUploads").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateIntegrityObservations").withIndex("by_driver_slot", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateDriverEvents").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateAchievements").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateMeaningfulPlayOperations").withIndex("by_driver_operation", (q) => q.eq("driverId", guestId)).collect(),
    ctx.db.query("freightFateProfileSnapshots").withIndex("by_driver", (q) => q.eq("driverId", guestId)).collect(),
  ]);
  for (const rows of owned) for (const row of rows) await ctx.db.delete(row._id);
  await ctx.db.delete(guest._id);
}

/**
 * Daily sweep: deletes guest drivers unused for 90 days. Reads the drivers
 * table one page at a time and schedules the next page, so one run stays
 * small. Account drivers are never deleted here.
 *
 *   npx convex run freightFateGuests:expireUnusedGuests --prod
 */
export const expireUnusedGuests = internalMutation({
  args: {
    now: v.optional(v.number()),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const cutoff = now - GUEST_UNUSED_MS;
    const page = await ctx.db
      .query("freightFateDrivers")
      .paginate({ numItems: GUEST_SCAN_PAGE, cursor: args.cursor ?? null });
    let deleted = 0;
    for (const driver of page.page) {
      if (driver.guest !== true || driver.authSubject !== undefined) continue;
      if ((await guestLastUsed(ctx, driver)) > cutoff) continue;
      await deleteUnusedGuest(ctx, driver, now);
      deleted += 1;
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.freightFateGuests.expireUnusedGuests, {
        now,
        cursor: page.continueCursor,
      });
    }
    return { deleted, done: page.isDone };
  },
});
