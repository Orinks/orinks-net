// One claim for every code a game speaks, for the shared connect page.
//
// Two kinds of code reach that page. Hearken games (Wicket's and the rest)
// store theirs in gamesActivations and claim them for a player. Freight Fate
// stores its own in freightFateActivations and claims them for a driver, with
// its ten-computer cap, computer names and guest adoption. Both kinds share
// one alphabet and format, and a new code is minted free in both tables, so
// a typed code names one row at most. claimCode looks in gamesActivations
// first, then in freightFateActivations.
//
// Neither claim is copied here. A shared game code goes to
// games.claimActivation, and a Freight Fate code to claimFreightFateCode,
// the body of freightFateActivation.claimActivation. Either way one call
// spends one unit of rate limit: games.claimActivation spends its own, and
// the one case it answers before spending (no player and no name) is
// answered here, after spending one.
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { api } from "./_generated/api";
import { consumeFreightFateWrite } from "./freightFateRateLimit";
import { CONNECT_CLAIM_LIMIT } from "./games";
import { claimFreightFateCode, normalizeUserCode } from "./freightFateActivation";

export const FREIGHT_FATE_GAME = "freight-fate";

// Written out because the handler calls through `api`, whose type is built
// from this module: without it TypeScript cannot settle the circle.
export type ClaimCodeResult =
  | { ok: true; game: string }
  | {
      ok: false;
      code:
        | "not_signed_in"
        | "rate_limited"
        | "unknown_code"
        | "too_many_computers"
        | "name_taken";
    }
  // The account has no player or driver to claim for. `game` says which, so
  // the page can ask for a player name or a driver name.
  | { ok: false; code: "name_needed"; game: string }
  | { ok: false; code: "name_rejected"; reason: "blocked" | "needs_letters" };

export const claimCode = mutation({
  args: {
    userCode: v.string(),
    // The name typed on the page, used only when the account has nothing to
    // name the new player or driver from. A claim never renames anyone.
    displayName: v.optional(v.string()),
    // "Name this computer", for a Freight Fate code. Left out, a new
    // computer is listed as "My computer" and a computer connecting again
    // keeps the name it had.
    label: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<ClaimCodeResult> => {
    // The server's clock, never the browser's. Date.now() is fixed for the
    // length of a mutation.
    const now = Date.now();
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { ok: false as const, code: "not_signed_in" as const };
    }

    const code = normalizeUserCode(args.userCode);
    const shared = code
      ? await ctx.db
          .query("gamesActivations")
          .withIndex("by_user_code", (q) => q.eq("userCode", code))
          .unique()
      : null;

    if (shared) {
      const player = await ctx.db
        .query("gamesPlayers")
        .withIndex("by_auth_subject", (q) => q.eq("authSubject", identity.subject))
        .unique();
      if (!player && !args.displayName) {
        // games.claimActivation would say "no_player" without spending, which
        // would tell a caller for free that the code is a live game code.
        // Spend from the same budget it uses, then ask for the name.
        const allowed = await consumeFreightFateWrite(ctx, {
          scope: "games_claim",
          driverId: identity.subject,
          now,
          limit: CONNECT_CLAIM_LIMIT,
        });
        if (!allowed) {
          return { ok: false as const, code: "rate_limited" as const };
        }
        // A dead code is said so now, not after the player has typed a name.
        if (shared.status !== "pending" || shared.expiresAt <= now) {
          return { ok: false as const, code: "unknown_code" as const };
        }
        return { ok: false as const, code: "name_needed" as const, game: shared.game };
      }
      const result = await ctx.runMutation(api.games.claimActivation, {
        userCode: args.userCode,
        displayName: args.displayName,
      });
      if (!result.ok && result.code === "no_player") {
        return { ok: false as const, code: "name_needed" as const, game: shared.game };
      }
      return result;
    }

    // A Freight Fate code, or no code at all: claimFreightFateCode spends the
    // rate limit and answers "unknown_code" for a code in neither table.
    //
    // An account with a player but no driver gets a driver named after the
    // player, when that name passes the driver name rules and is free;
    // otherwise the answer is "name_needed". A guest's code is adopted
    // first, as on /activate, so the guest's driver and its progress stay.
    let fallbackName: string | undefined;
    if (!args.displayName) {
      const player = await ctx.db
        .query("gamesPlayers")
        .withIndex("by_auth_subject", (q) => q.eq("authSubject", identity.subject))
        .unique();
      fallbackName = player?.displayName;
    }
    const result = await claimFreightFateCode(ctx, identity, {
      userCode: args.userCode,
      label: args.label,
      displayName: args.displayName,
      fallbackName,
      deadCodeFirst: true,
    });
    if (!result.ok) {
      if (result.code === "no_driver" || result.code === "name_needed") {
        return { ok: false as const, code: "name_needed" as const, game: FREIGHT_FATE_GAME };
      }
      return result;
    }
    return { ok: true as const, game: FREIGHT_FATE_GAME };
  },
});
