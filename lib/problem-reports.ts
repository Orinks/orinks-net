/**
 * Problem reports from Hearken games: a player's description of what went
 * wrong, the game's version and system, and its logs, posted by the game
 * and emailed to the developer by /api/problem-reports.
 *
 * The wire format is mailbag's (https://github.com/accessware/mailbag),
 * which hearken-report speaks: one JSON object, usually gzipped. Pure and
 * dependency-free so the route and its tests share one set of rules.
 */

import type { Translation } from "@/lib/message-translate";
import { formatMessage, type MessageValues } from "@/lib/i18n/format";
import englishReport from "@/messages/en/report.json";

/** The games whose reports are taken, by the name they send, lowercased. */
export const REPORT_APPS: readonly string[] = ["freight fate", "wicket's", "hello hearken"];

/** The most of a log a report carries; a game keeps the end of a longer one. */
export const MAX_LOG_BYTES = 1 << 20;
export const MAX_DESCRIPTION_CHARS = 20_000;
export const MAX_ATTACHMENTS = 4;
/** The most a gzipped body may unpack to: four logs and a long description. */
export const MAX_BODY_BYTES = 6 * 1024 * 1024;

/** Reports taken from one client address in a day, and in all. */
export const PER_ADDRESS_PER_DAY = 5;
export const PER_DAY = 100;
/**
 * Report forms opened from one client address in a day, and in all. Counted
 * apart from the reports above: opening the form sends no email, and a
 * player who opens it and closes it again has not used up a report.
 *
 * The count for everyone is a cost ceiling, not a guard against one
 * player: each address has its own. At 300 it could lock every player out
 * at once, and a player was turned away on 2026-12-03 with no report
 * emailed that day.
 */
export const OPENS_PER_ADDRESS_PER_DAY = 20;
export const OPENS_PER_DAY = 2000;

export type Attachment = { name: string; text: string };
/** One named fact about where the player was: `{ name: "Game", value: "Tightrope" }`. */
export type Detail = { name: string; value: string };
export const MAX_DETAILS = 8;

export type ProblemReport = {
  app: string;
  version: string;
  commit?: string;
  os: string;
  description: string;
  reply_to?: string;
  crashed: boolean;
  /** Where the player was; the first entry is the headline and goes in the subject. */
  details?: Detail[];
  attachments: Attachment[];
};

export type Parsed =
  | { ok: true; report: ProblemReport }
  | { ok: false; status: 400 | 413; error: string };

const ATTACHMENT_NAME = /^[A-Za-z0-9._-]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

function line(source: Record<string, unknown>, field: string, maxChars: number): string | { error: string } {
  const value = source[field];
  if (typeof value !== "string" || value.trim() === "") return { error: `${field} is empty` };
  if ([...value].length > maxChars) return { error: `${field} is too long` };
  if (CONTROL.test(value)) return { error: `${field} has a control character` };
  return value;
}

/** Whether `text` has the shape of an address; only DNS can say if it takes mail. */
export function looksLikeAddress(text: string): boolean {
  const at = text.indexOf("@");
  if (at <= 0) return false;
  const domain = text.slice(at + 1);
  return domain.includes(".") && !/\s/.test(text);
}

/**
 * Why the report page refused a field. The page shows `error.<code>` from the
 * `report` messages in its own language; the route sends the code beside the
 * English `error`.
 */
export type ReportErrorCode =
  | "description.missing"
  | "description.long"
  | "replyTo.missing"
  | "replyTo.invalid"
  | "replyTo.undeliverable";

/** The English text of a refusal, with the numbers it names. */
export function reportErrorEnglish(code: ReportErrorCode, values?: MessageValues): string {
  return formatMessage(englishReport[`error.${code}`], values, "en");
}

/** The refusal code for a reply address, or null when it is fine. */
export function replyToProblem(email: string): ReportErrorCode | null {
  const value = email.trim();
  if (value === "") return "replyTo.missing";
  if ([...value].length > 254 || CONTROL.test(value) || !looksLikeAddress(value)) {
    return "replyTo.invalid";
  }
  return null;
}

/** The error for a reply address, in English, or null when it is fine. */
export function describeReplyTo(email: string): string | null {
  const code = replyToProblem(email);
  return code ? reportErrorEnglish(code) : null;
}

/** The refusal code for a description, and the length it names, or null when it is fine. */
export function descriptionProblem(description: string): { code: ReportErrorCode; count?: number } | null {
  if (description.trim() === "") return { code: "description.missing" };
  const count = [...description].length;
  if (count > MAX_DESCRIPTION_CHARS) return { code: "description.long", count };
  return null;
}

/** A report held for the web form: what the game sent ahead, without a description. */
export type StoredDraft = {
  app: string;
  version: string;
  commit?: string;
  os: string;
  crashed: boolean;
  details?: Detail[];
  logs: Attachment[];
};

/** What the report page sends: the description, a reply address, and logs to leave out. */
export type FormSubmission = { description: string; reply_to: string; omit: string[] };

export type ParsedForm =
  | { ok: true; submission: FormSubmission }
  | { ok: false; status: 400 | 413; error: string; field?: "description" | "reply_to"; code?: ReportErrorCode };

export type ParseOptions = {
  /** For a report sent ahead of the web form, which has no description yet. */
  emptyDescription?: boolean;
};

/** The report in `body`, checked against the limits the game checks too. */
export function parseReport(body: unknown, options: ParseOptions = {}): Parsed {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "the report is not an object" };
  }
  const source = body as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const [field, max] of [["app", 64], ["version", 64], ["os", 200]] as const) {
    const value = line(source, field, max);
    if (typeof value !== "string") return { ok: false, status: 400, error: value.error };
    fields[field] = value;
  }
  let commit: string | undefined;
  if (source.commit !== undefined && source.commit !== null) {
    const value = line(source, "commit", 64);
    if (typeof value !== "string") return { ok: false, status: 400, error: value.error };
    commit = value;
  }
  const description = source.description ?? "";
  if (typeof description !== "string") return { ok: false, status: 400, error: "description is not text" };
  if (description.trim() === "" && !options.emptyDescription) {
    return { ok: false, status: 400, error: "description is empty" };
  }
  if ([...description].length > MAX_DESCRIPTION_CHARS) {
    return { ok: false, status: 413, error: "description is too long" };
  }
  let reply_to: string | undefined;
  // A report opened for the web form has no address yet; a finished report
  // needs one, or a reply goes to the sending address and never arrives.
  if (options.emptyDescription) {
    if (source.reply_to !== undefined && source.reply_to !== null) {
      const value = line(source, "reply_to", 254);
      if (typeof value !== "string") return { ok: false, status: 400, error: value.error };
      if (!looksLikeAddress(value)) return { ok: false, status: 400, error: "reply_to is not an email address" };
      reply_to = value;
    }
  } else {
    const value = line(source, "reply_to", 254);
    if (typeof value !== "string") return { ok: false, status: 400, error: value.error };
    if (!looksLikeAddress(value)) return { ok: false, status: 400, error: "reply_to is not an email address" };
    reply_to = value;
  }
  const crashed = source.crashed === true;
  const rawDetails = source.details ?? [];
  if (!Array.isArray(rawDetails)) return { ok: false, status: 400, error: "details is not a list" };
  if (rawDetails.length > MAX_DETAILS) return { ok: false, status: 413, error: "too many details" };
  const details: Detail[] = [];
  for (const entry of rawDetails) {
    if (!entry || typeof entry !== "object") return { ok: false, status: 400, error: "a detail is not an object" };
    const name = line(entry as Record<string, unknown>, "name", 40);
    if (typeof name !== "string") return { ok: false, status: 400, error: `detail ${name.error}` };
    const value = line(entry as Record<string, unknown>, "value", 200);
    if (typeof value !== "string") return { ok: false, status: 400, error: `detail ${value.error}` };
    details.push({ name, value });
  }
  const rawAttachments = source.attachments ?? [];
  if (!Array.isArray(rawAttachments)) return { ok: false, status: 400, error: "attachments is not a list" };
  if (rawAttachments.length > MAX_ATTACHMENTS) return { ok: false, status: 413, error: "too many attachments" };
  const attachments: Attachment[] = [];
  for (const entry of rawAttachments) {
    if (!entry || typeof entry !== "object") return { ok: false, status: 400, error: "an attachment is not an object" };
    const name = line(entry as Record<string, unknown>, "name", 64);
    if (typeof name !== "string") return { ok: false, status: 400, error: `attachment ${name.error}` };
    if (!ATTACHMENT_NAME.test(name)) {
      return { ok: false, status: 400, error: "an attachment name has characters other than letters, digits, '.', '-' and '_'" };
    }
    const text = (entry as Record<string, unknown>).text;
    if (typeof text !== "string") return { ok: false, status: 400, error: "an attachment has no text" };
    if (Buffer.byteLength(text, "utf8") > MAX_LOG_BYTES) return { ok: false, status: 413, error: "an attachment is too long" };
    attachments.push({ name, text });
  }
  return {
    ok: true,
    report: {
      app: fields.app,
      version: fields.version,
      ...(commit ? { commit } : {}),
      os: fields.os,
      description,
      ...(reply_to ? { reply_to } : {}),
      crashed,
      ...(details.length > 0 ? { details } : {}),
      attachments,
    },
  };
}

/** What the report page posted, checked the way a game's report is. */
export function parseFormSubmission(body: unknown): ParsedForm {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "the submission is not an object" };
  }
  const source = body as Record<string, unknown>;
  const description = typeof source.description === "string" ? source.description : "";
  const problem = descriptionProblem(description);
  if (problem) {
    return {
      ok: false,
      status: problem.code === "description.long" ? 413 : 400,
      error: reportErrorEnglish(problem.code, { limit: MAX_DESCRIPTION_CHARS, count: problem.count ?? 0 }),
      field: "description",
      code: problem.code,
    };
  }
  const address = typeof source.reply_to === "string" ? source.reply_to : "";
  const replyProblem = replyToProblem(address);
  if (replyProblem) {
    return { ok: false, status: 400, error: reportErrorEnglish(replyProblem), field: "reply_to", code: replyProblem };
  }
  const reply_to = address.trim();
  const omit = Array.isArray(source.omit)
    ? source.omit.filter((name): name is string => typeof name === "string")
    : [];
  return { ok: true, submission: { description, reply_to, omit } };
}

/** The report the page's submission makes with the draft the game sent ahead. */
export function reportFromDraft(draft: StoredDraft, submission: FormSubmission): ProblemReport {
  return {
    app: draft.app,
    version: draft.version,
    ...(draft.commit ? { commit: draft.commit } : {}),
    os: draft.os,
    description: submission.description,
    reply_to: submission.reply_to,
    crashed: draft.crashed,
    ...(draft.details && draft.details.length > 0 ? { details: draft.details } : {}),
    attachments: draft.logs.filter((log) => !submission.omit.includes(log.name)),
  };
}

/** Whether the relay takes reports from `app`. Case does not matter. */
export function takesApp(app: string): boolean {
  return REPORT_APPS.includes(app.trim().toLowerCase());
}

/**
 * The subject line: `[Freight Fate 1.9.6] crash: The window closed`, or
 * `[Wicket's 1.6.0, Tightrope] The rope swayed` when the report says where
 * the player was. A translated report's summary is the English.
 */
export function subjectOf(report: ProblemReport, translation?: Translation): string {
  const description = translation?.kind === "translated" ? translation.message : report.description;
  const first = description.split("\n").map((l) => l.trim()).find((l) => l !== "") ?? "";
  const summary = [...first].slice(0, 80).join("");
  const headline = report.details?.[0]?.value;
  const where = headline ? `, ${headline}` : "";
  return `[${report.app} ${report.version}${where}] ${report.crashed ? "crash: " : ""}${summary}`;
}

/** The line above a report whose translation did not come back. */
export const REPORT_TRANSLATION_UNAVAILABLE_NOTICE =
  "The AI translation was not available, so this is the report as it was sent.";

/**
 * The email body: what the player wrote, under a heading so it reads as the
 * report and not as a repeat of the subject, then the game and system details.
 * A translated report gives the English first and the player's own words
 * below it; the logs and details are never translated.
 */
export function bodyOf(report: ProblemReport, translation?: Translation): string {
  const written =
    translation?.kind === "translated"
      ? [
          `Translated from ${translation.language} by AI. The original follows the translation.`,
          "",
          "What happened:",
          translation.message.trim(),
          "",
          `Original, in ${translation.language}:`,
          report.description.trim(),
        ]
      : [
          ...(translation?.kind === "unavailable" ? [REPORT_TRANSLATION_UNAVAILABLE_NOTICE, ""] : []),
          "What happened:",
          report.description.trim(),
        ];
  const lines = [
    ...written,
    "",
    `App: ${report.app} ${report.version}${report.commit ? ` (commit ${report.commit})` : ""}`,
    ...(report.details ?? []).map((d) => `${d.name}: ${d.value}`),
    `System: ${report.os}`,
    `Crashed on its last run: ${report.crashed ? "yes" : "no"}`,
  ];
  if (report.reply_to) lines.push(`Reply to: ${report.reply_to}`);
  return lines.join("\n") + "\n";
}

export type Email = {
  subject: string;
  text: string;
  reply_to?: string;
  attachments: { filename: string; content: string }[];
};

/** The email for `report`, its logs attached as text files (Base64 for Resend). */
export function composeEmail(report: ProblemReport, translation?: Translation): Email {
  return {
    subject: subjectOf(report, translation),
    text: bodyOf(report, translation),
    ...(report.reply_to ? { reply_to: report.reply_to } : {}),
    attachments: report.attachments.map((a) => ({
      filename: a.name,
      content: Buffer.from(a.text, "utf8").toString("base64"),
    })),
  };
}

/** The blocked addresses and ranges in `PROBLEM_REPORT_BLOCK`: `203.0.113.7, 198.51.100.0/24`. */
export function parseBlockList(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[\s,]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    out = out * 256 + n;
  }
  return out;
}

/** Whether `ip` is one of the blocked addresses or inside a blocked IPv4 range. */
export function isBlocked(ip: string | null, blocked: readonly string[]): boolean {
  if (!ip) return false;
  const value = ipv4ToInt(ip);
  for (const entry of blocked) {
    if (entry === ip) return true;
    const slash = entry.indexOf("/");
    if (slash === -1 || value === null) continue;
    const base = ipv4ToInt(entry.slice(0, slash));
    const bits = Number(entry.slice(slash + 1));
    if (base === null || !Number.isInteger(bits) || bits < 0 || bits > 32) continue;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    if (((value & mask) >>> 0) === ((base & mask) >>> 0)) return true;
  }
  return false;
}
