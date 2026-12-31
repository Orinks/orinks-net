import { v } from "convex/values";
import { internalQuery } from "./_generated/server";
import { invariantsForLine } from "../lib/freight-fate-invariants";
import { knownBadgeCount, validateSharedProfile } from "./freightFateSharedProfileValidation";

// Release check for a synthetic game fixture. Never read or write a driver's
// saves. Unknown badges can pass backup validation but not the public tally.
export const checkCareerTwo = internalQuery({
  args: { fixture: v.string(), saveName: v.string() },
  handler: async (_, { fixture, saveName }) => {
    const result = validateSharedProfile(JSON.parse(fixture), saveName);
    if (!result.ok) return { ok: false, reason: result.reason };
    if (result.payload.created_line !== "2.0") return { ok: false, reason: "wrong_line" };
    const catalog = invariantsForLine(result.payload.created_line);
    const bytes = new TextEncoder().encode(JSON.stringify(catalog));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return {
      ok: !result.held,
      catalogSha256: Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join(""),
      knownBadges: knownBadgeCount(result.payload.achievements),
    };
  },
});
