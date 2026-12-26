"use node";

import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { anyApi } from "convex/server";
import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { signSharedProfile } from "./freightFateSharedProfileSigning";
import {
  MAX_SHARED_PROFILE_BYTES,
  SHARED_PROFILE_VALIDATOR_VERSION,
  type SharedProfileValidationOptions,
  validateSharedProfile,
} from "./freightFateSharedProfileValidation";
import { validateMeaningfulPlay } from "./freightFateMeaningfulPlay";

function signingConfig() {
  const privateKey = process.env.FREIGHT_FATE_PROFILE_SIGNING_PRIVATE_KEY;
  const keyId = process.env.FREIGHT_FATE_PROFILE_SIGNING_KEY_ID;
  if (!privateKey || !keyId || !/^\d{4}-\d{2}(?:-[a-z0-9-]+)?$/.test(keyId)) return null;
  return { privateKey, keyId };
}

function decodeAndValidate(
  content: ArrayBuffer,
  saveName: string,
  expectedHash: string,
  options: SharedProfileValidationOptions = {},
) {
  const bytes = Buffer.from(content);
  if (createHash("sha256").update(bytes).digest("hex") !== expectedHash) {
    return { ok: false as const, reason: "hash_mismatch" };
  }
  let payload: unknown;
  try {
    payload = JSON.parse(gunzipSync(bytes, {
      maxOutputLength: MAX_SHARED_PROFILE_BYTES + 1,
    }).toString("utf8"));
  } catch {
    return { ok: false as const, reason: "invalid_schema" };
  }
  const validation = validateSharedProfile(payload, saveName, options);
  if (!validation.ok) return validation;
  return { ok: true as const, payload: validation.payload, held: validation.held };
}

function signPayload(payload: Record<string, unknown>, now: number) {
  const config = signingConfig();
  if (!config) return null;
  try {
    return {
      sig: signSharedProfile(payload, config.privateKey),
      keyId: config.keyId,
      signedAt: new Date(now).toISOString(),
      validatorVersion: SHARED_PROFILE_VALIDATOR_VERSION,
    };
  } catch {
    return null;
  }
}

export const uploadValidatedSave = action({
  args: {
    driverId: v.string(), driverTokenHash: v.string(), saveName: v.string(),
    saveVersion: v.number(), parentRevision: v.union(v.number(), v.null()),
    contentHash: v.string(), content: v.bytes(), summary: v.string(),
    clientVersion: v.optional(v.string()), meaningfulPlay: v.optional(v.any()),
    // Sent by builds that know the review_declined reason and the
    // clearIntegrityFlag reply.
    reviewAware: v.optional(v.boolean()),
    // The fingerprint of a career's save file as it arrived on this
    // computer, sent when the game marked it for failing another computer's
    // signature. See freightFateSaves.recordIntegrityObservation.
    copiedFrom: v.optional(v.string()),
    // Accepted only for direct callers of the former action contract. It is
    // intentionally ignored; security-sensitive time always comes from the
    // Convex runtime clock.
    now: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Record<string, unknown>> => {
    const now = Date.now();
    const authorized = await ctx.runQuery(anyApi.freightFateSaves.authorizeSaveAction, {
      driverId: args.driverId, driverTokenHash: args.driverTokenHash,
    });
    if (!authorized) return { ok: false, reason: "unauthorized" };
    const meaningfulPlay = validateMeaningfulPlay(args.meaningfulPlay, now);
    if (!meaningfulPlay.ok) return { ok: false, reason: "invalid_meaningful_play" };
    // A money or XP check that fails holds the backup for review instead of
    // refusing it (see the integrity review below).
    const validation = decodeAndValidate(
      args.content,
      args.saveName,
      args.contentHash,
      { holdArithmetic: true },
    );
    if (!validation.ok) {
      // The arithmetic reasons used to stamp a sticky integrityFlag here, which
      // hid the driver from every public surface until a human cleared it. The
      // rules behind those two verdicts were provably wrong in the player's
      // disfavour -- the XP ceiling sat below the game's own rate, and the
      // money check priced granted equipment as if it had been bought -- and
      // the one flag they raised in production was a false positive on an
      // ordinary level 2 career. A rejected upload already stops a bad save
      // from reaching the board; branding the account on top of it is a
      // verdict this arithmetic has not earned.
      //
      // Keep the evidence instead. Real edits are convicted offline against a
      // retained payload (ff-admin/save_forensics.py), which is what caught
      // every confirmed case, and setIntegrityFlag stamps the result by hand.
      //
      // Every refusal family is retained, not just the arithmetic ones.
      // Schema-family refusals used to vanish without a trace, and four
      // honest-save bugs in a row (stale badge catalog, cross-line fields,
      // assigned-tractor possession, start-option money) each had to be
      // diagnosed blind because the payload that would have named the bug
      // in seconds was thrown away. Rate limiting already bounds the rows.
      await ctx.runMutation(anyApi.freightFateSaves.recordRejectedUpload, {
        driverId: args.driverId,
        driverTokenHash: args.driverTokenHash,
        reason: validation.reason,
        saveName: args.saveName,
        saveVersion: args.saveVersion,
        contentHash: args.contentHash,
        content: args.content,
        clientVersion: args.clientVersion,
        now,
      });
      return { ok: false, reason: validation.reason };
    }
    if (validation.payload.version !== args.saveVersion) {
      return { ok: false, reason: "unsupported_version" };
    }
    // A profile marked modified is a risk signal, never a verdict: the same
    // mark is raised by copying a career to a second computer, which is
    // honest, as readily as by an edit. It has already been through the full
    // gate above, so it backs up as usual and waits in the owner's daily
    // digest (freightFateReview.ts). Declined, it is refused; accepted, the
    // reply tells the game to clear its mark.
    //
    // A backup that failed a money or XP check waits in the same digest,
    // stored but not published. Those checks used to refuse the upload,
    // which cost honest players their backups whenever the arithmetic was
    // wrong (unbooked detention pay, 2026-12-25).
    let clearIntegrityFlag = false;
    let publish = true;
    const held = validation.held;
    if (validation.payload.integrity_modified === true || held) {
      const review = await ctx.runMutation(anyApi.freightFateSaves.recordIntegrityObservation, {
        driverId: args.driverId,
        driverTokenHash: args.driverTokenHash,
        saveName: args.saveName,
        saveVersion: args.saveVersion,
        contentHash: args.contentHash,
        content: args.content,
        summary: args.summary,
        clientVersion: args.clientVersion,
        copiedFrom: args.copiedFrom,
        ...(held ? { held: { reason: held.reason, detail: held.detail } } : {}),
        now,
      });
      if (review === null) return { ok: false, reason: "unauthorized" };
      clearIntegrityFlag = review.status === "accepted"
        && validation.payload.integrity_modified === true;
      publish = review.publish;
    }
    const signed = signPayload(validation.payload, now);
    if (!signed) return { ok: false, reason: "signing_unavailable" };
    const {
      meaningfulPlay: _unvalidatedMeaningfulPlay,
      now: _callerSuppliedNow,
      reviewAware: _reviewAware,
      copiedFrom: _copiedFrom,
      ...request
    } = args;
    const stored: Record<string, unknown> = await ctx.runMutation(
      anyApi.freightFateSaves.storeValidatedSave,
      {
        ...request,
        ...signed,
        payload: validation.payload,
        ...(meaningfulPlay.value === undefined ? {} : { meaningfulPlay: meaningfulPlay.value }),
        ...(held ? { held: true } : {}),
        ...(publish ? {} : { publish: false }),
      },
    );
    if (stored.ok !== true) {
      // Builds that predate review would treat an unknown reason as a network
      // fault and retry every two minutes, so they get a refusal they already
      // treat as final.
      return stored.reason === "review_declined" && args.reviewAware !== true
        ? { ...stored, reason: "invalid_career" }
        : stored;
    }
    return clearIntegrityFlag ? { ...stored, clearIntegrityFlag } : stored;
  },
});

// One-time repair for drivers hidden by the validator rollout: re-validate
// each unverified snapshot's newest stored revision and stamp it (see
// freightFateSaves.listBackfillTargets). Run from the CLI:
//   npx convex run freightFateSaveActions:backfillVerifiedSnapshots '{"now": <ms>}' --prod
export const backfillVerifiedSnapshots = internalAction({
  args: { now: v.number() },
  handler: async (ctx, args): Promise<Array<Record<string, unknown>>> => {
    const targets: Array<{ saveId: string }> = await ctx.runQuery(
      anyApi.freightFateSaves.listBackfillTargets,
      {},
    );
    const report: Array<Record<string, unknown>> = [];
    for (const target of targets) {
      const stored = await ctx.runQuery(anyApi.freightFateSaves.readSaveForBackfill, {
        saveId: target.saveId,
      });
      if (!stored) {
        report.push({ saveId: target.saveId, ok: false, reason: "save_not_found" });
        continue;
      }
      const validation = decodeAndValidate(
        stored.content,
        stored.row.saveName,
        stored.row.contentHash,
      );
      if (!validation.ok) {
        report.push({ driverId: stored.row.driverId, ok: false, reason: validation.reason });
        continue;
      }
      if (validation.payload.version !== stored.row.saveVersion) {
        report.push({ driverId: stored.row.driverId, ok: false, reason: "unsupported_version" });
        continue;
      }
      const signed = signPayload(validation.payload, args.now);
      if (!signed) {
        report.push({ driverId: stored.row.driverId, ok: false, reason: "signing_unavailable" });
        continue;
      }
      const stamped = await ctx.runMutation(anyApi.freightFateSaves.stampBackfilledSnapshot, {
        saveId: target.saveId,
        ...signed,
        payload: validation.payload,
      });
      report.push({
        driverId: stored.row.driverId,
        revision: stored.row.revision,
        ...stamped,
      });
    }
    return report;
  },
});

export const downloadValidatedSave = action({
  args: {
    driverId: v.string(), driverTokenHash: v.string(), saveName: v.string(),
    revision: v.optional(v.number()), now: v.number(),
  },
  handler: async (ctx, args): Promise<Record<string, unknown>> => {
    const result = await ctx.runQuery(anyApi.freightFateSaves.readSaveForAction, {
      driverId: args.driverId,
      driverTokenHash: args.driverTokenHash,
      saveName: args.saveName,
      revision: args.revision,
    });
    if (!result.ok) return result;
    // A backup held for review is the player's to restore, so a failed
    // money or XP check does not stop the download.
    const validation = decodeAndValidate(
      result.content,
      result.row.saveName,
      result.row.contentHash,
      { holdArithmetic: true },
    );
    if (!validation.ok) return { ok: false, reason: validation.reason };
    let signed = result.row.sig && result.row.keyId && result.row.signedAt && result.row.validatorVersion
      ? {
          sig: result.row.sig,
          keyId: result.row.keyId,
          signedAt: result.row.signedAt,
          validatorVersion: result.row.validatorVersion,
        }
      : signPayload(validation.payload, args.now);
    if (!signed) return { ok: false, reason: "signing_unavailable" };
    if (!result.row.sig) {
      const attached = await ctx.runMutation(anyApi.freightFateSaves.attachLegacySignature, {
        driverId: args.driverId, driverTokenHash: args.driverTokenHash, saveId: result.row._id,
        ...signed, payload: validation.payload, now: args.now,
      });
      if (!attached.ok) return attached;
    }
    // Absolution. This profile carries the client's "changed outside the
    // game" mark and has just passed the full gate on a signed revision.
    // Tell the client to clear the mark -- but only once the owner has
    // accepted this career: a marked backup is stored while its review
    // waits, and restoring it must not wash the mark off before anyone has
    // looked.
    const absolve = validation.payload.integrity_modified === true &&
      await ctx.runQuery(anyApi.freightFateSaves.integrityReviewStatus, {
        driverId: args.driverId, saveName: args.saveName,
      }) === "accepted";
    return {
      ok: true,
      saveName: result.row.saveName,
      revision: result.row.revision,
      saveVersion: result.row.saveVersion,
      contentHash: result.row.contentHash,
      sizeBytes: result.row.sizeBytes,
      summary: result.row.summary,
      createdAt: result.row.createdAt,
      content: result.content,
      ...(absolve ? { clearIntegrityFlag: true } : {}),
      ...signed,
    };
  },
});
