import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { driverIdFromName, SHARING_CONSENT_VERSION } from "./freightFate";
import { screenDisplayName } from "./moderation";

// Moderation hammer for driver names that break the published naming rules
// (/freight-fate/online/rules). Internal-only: run it from the Convex
// dashboard or the CLI, e.g.
//
//   npx convex run freightFateAdmin:forceRename '{"driverId":"<id>"}'
//
// It replaces the display name with an anonymous placeholder (or the given
// newName) and sets needsRename, which the setup page surfaces as "choose a
// new name" — provisionDriver clears the flag once a screened name is saved.
//
// Pass regenerateId when the offending text is baked into the public slug
// itself (the slug is derived from the name). That rewrites the driverId on
// the driver row, its journal events, and its cloud saves, and drops the live
// presence row. The player's token keeps working, but the game posts under
// the old id until the player pastes the NEW Driver ID from the setup page,
// so expect their sharing to pause until they do.
export const forceRename = internalMutation({
  args: {
    driverId: v.string(),
    newName: v.optional(v.string()),
    regenerateId: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const driver = await ctx.db
      .query("freightFateDrivers")
      .withIndex("by_driver_id", (q) => q.eq("driverId", args.driverId))
      .unique();

    if (!driver) {
      throw new Error(`No driver with id "${args.driverId}".`);
    }

    // The default borrows the id's last four characters, which are random
    // hex and now and then read as a blocked word ("455d"); plain "Driver"
    // stands in then, so a rename never fails on a name nobody chose.
    const borrowed = `Driver ${driver.driverId.slice(-4)}`;
    const displayName = args.newName?.trim().replace(/\s+/g, " ").slice(0, 48)
      || (screenDisplayName(borrowed).ok ? borrowed : "Driver");
    const replacementVerdict = screenDisplayName(displayName);
    if (!replacementVerdict.ok) {
      throw new Error(`Replacement name "${displayName}" fails screening (${replacementVerdict.reason}).`);
    }

    let driverId = driver.driverId;

    if (args.regenerateId) {
      driverId = driverIdFromName(displayName);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const clash = await ctx.db
          .query("freightFateDrivers")
          .withIndex("by_driver_id", (q) => q.eq("driverId", driverId))
          .unique();
        if (!clash) {
          break;
        }
        driverId = driverIdFromName(displayName);
      }

      const events = await ctx.db
        .query("freightFateDriverEvents")
        .withIndex("by_driver", (q) => q.eq("driverId", driver.driverId))
        .collect();
      for (const event of events) {
        await ctx.db.patch(event._id, { driverId });
      }

      const saves = await ctx.db
        .query("freightFateSaves")
        .withIndex("by_driver", (q) => q.eq("driverId", driver.driverId))
        .collect();
      for (const save of saves) {
        await ctx.db.patch(save._id, { driverId });
      }

      const saveContent = await ctx.db
        .query("freightFateSaveContent")
        .withIndex("by_driver", (q) => q.eq("driverId", driver.driverId))
        .collect();
      for (const content of saveContent) {
        await ctx.db.patch(content._id, { driverId });
      }

      // Presence is ephemeral; the next heartbeat under the old id simply
      // reports driver_not_found until the player updates the game. Both
      // halves go: the board row and the heartbeat row that keeps it alive.
      const presence = await ctx.db
        .query("freightFatePresence")
        .withIndex("by_driver_id", (q) => q.eq("driverId", driver.driverId))
        .unique();
      if (presence) {
        await ctx.db.delete(presence._id);
      }
      const beat = await ctx.db
        .query("freightFatePresenceBeats")
        .withIndex("by_driver_id", (q) => q.eq("driverId", driver.driverId))
        .unique();
      if (beat) {
        await ctx.db.delete(beat._id);
      }
    }

    await ctx.db.patch(driver._id, {
      driverId,
      displayName,
      needsRename: true,
      updatedAt: Date.now(),
    });

    return { driverId, displayName, regeneratedId: driverId !== args.driverId };
  },
});

// Hand a driver to a different Clerk account. The setup page finds a driver
// by the signed-in account's Clerk subject, so a player who deletes their
// account and signs up again cannot reach their own driver any more — while
// the game keeps posting to it with a device token that still works. Without
// this the only answer was to throw the career away. Internal only:
//
//   npx convex run freightFateAdmin:reassignDriver <json> --prod
//
// where <json> is {"driverId":"<id>","authSubject":"user_..."}. Accounts
// deleted from here on take their driver with them
// (convex/accountDeletion.ts), so this is for the rows that predate that.
export const reassignDriver = internalMutation({
  args: {
    driverId: v.string(),
    authSubject: v.string(),
  },
  handler: async (ctx, args) => {
    const driver = await ctx.db
      .query("freightFateDrivers")
      .withIndex("by_driver_id", (q) => q.eq("driverId", args.driverId))
      .unique();

    if (!driver) {
      throw new Error(`No driver with id "${args.driverId}".`);
    }

    // One driver per account, as provisionDriver assumes: a second row under
    // the same subject would make every by_auth_subject lookup throw.
    const held = await ctx.db
      .query("freightFateDrivers")
      .withIndex("by_auth_subject", (q) => q.eq("authSubject", args.authSubject))
      .unique();
    if (held && held._id !== driver._id) {
      throw new Error(`That account already owns driver "${held.driverId}".`);
    }

    await ctx.db.patch(driver._id, { authSubject: args.authSubject, updatedAt: Date.now() });

    return { driverId: driver.driverId, displayName: driver.displayName };
  },
});

// Set or clear a driver's save-tamper flag. This is now the ONLY way one is
// raised: upload screening rejects a bad save and keeps the payload
// (listRejectedUploads below), but never brands the account, because the
// arithmetic behind those verdicts proved wrong in the accusing direction.
// Decide from offline forensics, then stamp here. While flagged, the driver is
// hidden from the live board, the updates feed, and their public profile;
// their game and cloud backups keep working. Internal only:
//
//   npx convex run freightFateAdmin:setIntegrityFlag \
//     '{"driverId":"<id>","flag":"impossible_money"}' --prod
//   npx convex run freightFateAdmin:setIntegrityFlag \
//     '{"driverId":"<id>","flag":null}' --prod          # clear after review
export const setIntegrityFlag = internalMutation({
  args: {
    driverId: v.string(),
    flag: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    const driver = await applyIntegrityFlag(ctx, args.driverId, args.flag);
    if (!driver) {
      throw new Error(`No driver with id "${args.driverId}".`);
    }
    return {
      driverId: driver.driverId,
      displayName: driver.displayName,
      integrityFlag: args.flag,
    };
  },
});

/** Stamp or clear the flag; shared with a declined integrity review. */
export async function applyIntegrityFlag(ctx: MutationCtx, driverId: string, flag: string | null) {
  const driver = await ctx.db
    .query("freightFateDrivers")
    .withIndex("by_driver_id", (q) => q.eq("driverId", driverId))
    .unique();
  if (!driver) return null;

  await ctx.db.patch(driver._id, {
    integrityFlag: flag === null ? undefined : flag.slice(0, 32),
    integrityFlaggedAt: flag === null ? undefined : Date.now(),
  });

  // The live board reads a denormalized flag on the presence row, not this
  // driver row, so raising the verdict has to reach in and hold the listing
  // now rather than at the driver's next heartbeat. Clearing it after
  // review restores the listing the same way.
  const presence = await ctx.db
    .query("freightFatePresence")
    .withIndex("by_driver_id", (q) => q.eq("driverId", driverId))
    .unique();
  if (presence) {
    await ctx.db.patch(presence._id, {
      listed:
        flag === null &&
        driver.visibility === "public" &&
        driver.sharingConsentVersion === SHARING_CONSENT_VERSION,
    });
  }
  return driver;
}

// Who runs what: one line per driver with the game build it last posted from
// (stamped by updatePresence, journal events, or Cloud Backup upload) and any
// sticky save-tamper verdict from upload screening. Internal only — build
// identity and integrity flags are moderation data, never shown on the site.
// Run it from the dashboard or the CLI:
//
//   npx convex run freightFateAdmin:listClientVersions
//
// clientVersion is null for drivers who have not posted since version
// stamping shipped (or who run a game from before it); clientVersionAt is
// when the reported build was FIRST seen, not the last heartbeat. Clear a
// reviewed integrityFlag by editing the driver row in the dashboard.
export const listClientVersions = internalQuery({
  args: {},
  handler: async (ctx) => {
    const drivers = await ctx.db.query("freightFateDrivers").collect();
    return drivers
      .map((driver) => ({
        driverId: driver.driverId,
        displayName: driver.displayName,
        clientVersion: driver.lastClientVersion ?? null,
        clientVersionAt: driver.lastClientVersionAt ?? null,
        integrityFlag: driver.integrityFlag ?? null,
        integrityFlaggedAt: driver.integrityFlaggedAt ?? null,
      }))
      .sort((a, b) => (b.clientVersionAt ?? 0) - (a.clientVersionAt ?? 0));
  },
});

// Uploads rejected for self-contradicting arithmetic, newest first. Screening
// no longer brands an account on these — it rejects the upload and keeps the
// payload, and a flag is a human call made after reading one. Internal only:
//
//   npx convex run freightFateAdmin:listRejectedUploads --prod
//   npx convex run freightFateAdmin:listRejectedUploads '{"driverId":"<id>"}' --prod
//
// The payload itself is deliberately not returned here — pull it by _id and
// run it through ff-admin/save_forensics.py rather than eyeballing base64.
export const listRejectedUploads = internalQuery({
  args: { driverId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const rows = args.driverId
      ? await ctx.db
        .query("freightFateRejectedUploads")
        .withIndex("by_driver", (q) => q.eq("driverId", args.driverId as string))
        .collect()
      : await ctx.db.query("freightFateRejectedUploads").collect();
    return rows
      .map((row) => ({
        id: row._id,
        driverId: row.driverId,
        reason: row.reason,
        saveName: row.saveName,
        saveVersion: row.saveVersion,
        clientVersion: row.clientVersion ?? null,
        contentHash: row.contentHash,
        rejectedAt: row.rejectedAt,
      }))
      .sort((a, b) => b.rejectedAt - a.rejectedAt);
  },
});

// Careers whose backups arrived carrying the client's own "changed outside
// the game" mark, newest first, with where each review stands (see
// freightFateSaves.recordIntegrityObservation). The mark can mean an honest
// copy to a second computer, a save edited on disk, or the runtime money
// guard tripping. Internal only:
//
//   npx convex run freightFateAdmin:listIntegrityObservations --prod
//   npx convex run freightFateAdmin:listIntegrityObservations '{"driverId":"<id>"}' --prod
export const listIntegrityObservations = internalQuery({
  args: { driverId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const rows = args.driverId
      ? await ctx.db
        .query("freightFateIntegrityObservations")
        .withIndex("by_driver_slot", (q) => q.eq("driverId", args.driverId as string))
        .collect()
      : await ctx.db.query("freightFateIntegrityObservations").collect();
    return rows
      .map((row) => ({
        id: row._id,
        driverId: row.driverId,
        saveName: row.saveName,
        saveVersion: row.saveVersion,
        clientVersion: row.clientVersion ?? null,
        contentHash: row.contentHash,
        firstObservedAt: row.firstObservedAt,
        lastObservedAt: row.lastObservedAt,
        observations: row.observations,
        status: row.status ?? "pending",
        decidedAt: row.decidedAt ?? null,
        heldReason: row.heldReason ?? null,
        heldDetail: row.heldDetail ?? null,
      }))
      .sort((a, b) => b.lastObservedAt - a.lastObservedAt);
  },
});
