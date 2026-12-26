"use node";

// The daily review digest: one email listing every Freight Fate career
// waiting for review, with an Accept and a Decline link each. Sent only when
// at least one has a marked backup the last digest did not include.
import { gunzipSync } from "node:zlib";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { levelForXp } from "./freightFateProfileProjection";
import { REVIEW_LINK_TTL_MS, signReviewClaim, waitingReason } from "./freightFateReview";

const RESEND_SEND_URL = "https://api.resend.com/emails";

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dollars(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value).toLocaleString("en-US")} dollars`
    : "unknown";
}

function day(ms: number) {
  return new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

// What the reviewer judges: the balance against what the career has ever
// earned, and how far along it is. Read from the latest backup waiting.
function careerFacts(content: ArrayBuffer | null) {
  if (!content) return null;
  try {
    const profile = JSON.parse(gunzipSync(Buffer.from(content)).toString("utf8"));
    const career = profile?.career ?? {};
    return {
      money: dollars(profile?.money),
      earnings: dollars(career.total_earnings),
      level: typeof career.xp === "number" ? levelForXp(career.xp) : null,
      deliveries: typeof career.deliveries === "number" ? career.deliveries : null,
      miles: typeof career.total_miles === "number" ? Math.round(career.total_miles) : null,
    };
  } catch {
    return null;
  }
}

type DigestRow = {
  id: Id<"freightFateIntegrityObservations">;
  driverId: string;
  displayName: string;
  saveName: string;
  summary: string | null;
  clientVersion: string | null;
  firstObservedAt: number;
  lastObservedAt: number;
  observations: number;
  isNew: boolean;
  autoAccepted: boolean;
  content: ArrayBuffer | null;
  heldReason: string | null;
  heldDetail: string | null;
};

export const sendReviewDigest = internalAction({
  args: {},
  handler: async (ctx): Promise<{ sent: boolean; reason?: string; careers?: number }> => {
    const rows: DigestRow[] = await ctx.runQuery(internal.freightFateReview.listReviewDigest, {});
    // A newspaper build that failed is reported even on a day with nothing
    // else to say.
    const paperLines: string[] = await ctx.runQuery(internal.freightFatePaper.unreportedFailures, {});
    if (rows.length === 0 && paperLines.length === 0) return { sent: false, reason: "nothing_new" };
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.CONTACT_FROM_EMAIL;
    const to = process.env.CONTACT_TO_EMAIL;
    const site = process.env.CONVEX_SITE_URL;
    if (!apiKey || !from || !to || !site) {
      console.warn("Freight Fate review digest not sent: email or site URL is not configured.");
      return { sent: false, reason: "not_configured" };
    }
    const now = Date.now();
    const expiresAt = now + REVIEW_LINK_TTL_MS;
    const text: string[] = [];
    const html: string[] = [];
    const waiting = rows.filter((row) => !row.autoAccepted);
    const moved = rows.filter((row) => row.autoAccepted);
    for (const row of waiting) {
      const link = async (decision: "accepted" | "declined") => {
        const token = await signReviewClaim({
          id: row.id, decision, firstObservedAt: row.firstObservedAt, expiresAt,
        });
        return token ? `${site}/freight-fate/review?t=${encodeURIComponent(token)}` : null;
      };
      const accept = await link("accepted");
      const decline = await link("declined");
      if (!accept || !decline) {
        console.warn("Freight Fate review digest not sent: the review secret is not configured.");
        return { sent: false, reason: "not_configured" };
      }
      const facts = careerFacts(row.content);
      const lines = [
        `${row.saveName}, driven by ${row.displayName} (${row.driverId})${row.isNew ? ", new since the last digest" : ""}`,
        facts
          ? `Balance ${facts.money}; lifetime earnings ${facts.earnings}; level ${facts.level ?? "unknown"}; ` +
            `${facts.deliveries ?? "unknown"} deliveries; ${facts.miles ?? "unknown"} miles.`
          : "The latest backup could not be read.",
        waitingReason(row.heldReason, row.heldDetail),
        `${row.observations} backup${row.observations === 1 ? "" : "s"} waiting, first ${day(row.firstObservedAt)}, latest ${day(row.lastObservedAt)}, build ${row.clientVersion ?? "unknown"}.`,
      ];
      text.push([...lines, `Accept: ${accept}`, `Decline: ${decline}`].join("\n"));
      html.push(
        `<h2>${escapeHtml(row.saveName)}</h2>` +
        lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("") +
        `<p><a href="${escapeHtml(accept)}">Accept ${escapeHtml(row.saveName)}</a></p>` +
        `<p><a href="${escapeHtml(decline)}">Decline ${escapeHtml(row.saveName)}</a></p>`,
      );
    }
    if (moved.length > 0) {
      const lines = moved.map((row) =>
        `${row.saveName}, driven by ${row.displayName} (${row.driverId}), ${day(row.lastObservedAt)}`);
      const lead = "Accepted automatically as computer moves: each arrived as an exact copy of a " +
        "backup the server had already stored unmarked.";
      text.push([lead, ...lines].join("\n"));
      html.push(`<h2>Computer moves</h2><p>${escapeHtml(lead)}</p><ul>` +
        lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("") + "</ul>");
    }
    if (paperLines.length > 0) {
      text.push(paperLines.join("\n"));
      html.push(`<h2>The paper</h2>` + paperLines.map((line) => `<p>${escapeHtml(line)}</p>`).join(""));
    }
    const intro = rows.length === 0
      ? "No Freight Fate careers are waiting for review, but the paper needs a look."
      : waiting.length === 0
      ? "No Freight Fate careers are waiting for review."
      : `${waiting.length} Freight Fate career${waiting.length === 1 ? " is" : "s are"} waiting for review. ` +
      "A career waits when it is marked as changed outside the game, which also happens when a player " +
      "copies a career to another computer, or when it is held because its money or XP is more than " +
      "its record allows. It keeps backing up until you decide, but a held career's public profile " +
      "does not update. Accept clears the mark or lifts the hold; Decline stops its backups and hides " +
      "the driver's public profile. Links open a confirmation page and expire in 14 days; the next " +
      "digest carries fresh ones.";
    const subject = waiting.length > 0
      ? `Freight Fate: ${waiting.length} career${waiting.length === 1 ? "" : "s"} waiting for review`
      : moved.length > 0
        ? `Freight Fate: ${moved.length} computer move${moved.length === 1 ? "" : "s"} accepted`
        : "Freight Fate: the paper did not publish";
    const response = await fetch(RESEND_SEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: [intro, ...text].join("\n\n"),
        html: `<p>${escapeHtml(intro)}</p>${html.join("")}`,
      }),
    });
    if (!response.ok) {
      console.warn(`Freight Fate review digest failed: Resend answered ${response.status}.`);
      return { sent: false, reason: `resend_${response.status}` };
    }
    await ctx.runMutation(internal.freightFateReview.markDigestSent, {
      ids: rows.map((row) => row.id),
      now,
    });
    if (paperLines.length > 0) await ctx.runMutation(internal.freightFatePaper.markFailuresReported, {});
    return { sent: true, careers: rows.length };
  },
});
