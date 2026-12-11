/**
 * Validation and formatting for the /contact form.
 *
 * Pure and dependency-free on purpose: the browser runs it to show inline
 * errors before a request goes out, and app/api/contact/route.ts runs the
 * exact same function again on the server, because client validation is a
 * convenience and never a control.
 */

import englishMessages from "@/messages/en/contact.json";
import { formatMessage, type MessageValues } from "@/lib/i18n/format";

export type ContactField = "name" | "email" | "subject" | "message";

export type ContactValues = Record<ContactField, string>;

export type ContactErrors = Partial<Record<ContactField, string>>;

/**
 * Why a field was refused. The form shows each in the page's language from
 * the `contact` messages (`error.<code>`); the route sends the codes beside
 * the English `fieldErrors`, which callers that send no language still read.
 */
export type ContactErrorCode =
  | "name.missing"
  | "name.long"
  | "name.breaks"
  | "email.missing"
  | "email.long"
  | "email.shape"
  | "subject.missing"
  | "subject.long"
  | "subject.breaks"
  | "message.missing"
  | "message.long";

export type ContactErrorCodes = Partial<Record<ContactField, ContactErrorCode>>;

/** Where mail can go when the form cannot send. */
export const CONTACT_EMAIL = "orin8722@gmail.com";

/** A message of the `contact` namespace, filled in, in some language. */
export type ContactSay = (key: string, values?: MessageValues) => string;

const sayEnglish: ContactSay = (key, values) =>
  formatMessage((englishMessages as Record<string, string>)[key] ?? key, values, "en");

export const CONTACT_FIELDS: readonly ContactField[] = [
  "name",
  "email",
  "subject",
  "message",
] as const;

export const CONTACT_LIMITS: Record<ContactField, number> = {
  name: 100,
  // 254 is the maximum length of an email address per RFC 5321.
  email: 254,
  subject: 150,
  message: 5000,
};

const EMPTY_VALUES: ContactValues = { name: "", email: "", subject: "", message: "" };

/**
 * Deliberately loose. The only address that truly validates is one that
 * receives mail, so this rejects the shapes that are certainly wrong
 * (no @, no dot in the domain, whitespace) and lets everything else through
 * rather than turning a real person away over a legal-but-unusual address.
 */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/** CR and LF terminate mail headers; anything containing them is an injection. */
const HEADER_BREAK = /[\r\n]/;

function readString(source: unknown, field: ContactField): string {
  if (!source || typeof source !== "object") {
    return "";
  }
  const value = (source as Record<string, unknown>)[field];
  return typeof value === "string" ? value : "";
}

/** The text of a field error, in the language `say` speaks. */
export function contactErrorText(code: ContactErrorCode, say: ContactSay, lang: string): string {
  const field = code.slice(0, code.indexOf(".")) as ContactField;
  // The English page has always written these limits without a separator
  // ("5000"); other languages get the number as their readers write it.
  const limit = lang === "en" ? String(CONTACT_LIMITS[field]) : CONTACT_LIMITS[field];
  return say(`error.${code}`, { limit });
}

export function validateContactSubmission(input: unknown): {
  values: ContactValues;
  errors: ContactErrors;
  codes: ContactErrorCodes;
} {
  const values: ContactValues = { ...EMPTY_VALUES };
  const codes: ContactErrorCodes = {};

  for (const field of CONTACT_FIELDS) {
    values[field] = readString(input, field).trim();
  }
  values.email = values.email.toLowerCase();

  if (!values.name) {
    codes.name = "name.missing";
  } else if (values.name.length > CONTACT_LIMITS.name) {
    codes.name = "name.long";
  } else if (HEADER_BREAK.test(values.name)) {
    codes.name = "name.breaks";
  }

  if (!values.email) {
    codes.email = "email.missing";
  } else if (values.email.length > CONTACT_LIMITS.email) {
    codes.email = "email.long";
  } else if (HEADER_BREAK.test(values.email) || !EMAIL_SHAPE.test(values.email)) {
    codes.email = "email.shape";
  }

  if (!values.subject) {
    codes.subject = "subject.missing";
  } else if (values.subject.length > CONTACT_LIMITS.subject) {
    codes.subject = "subject.long";
  } else if (HEADER_BREAK.test(values.subject)) {
    codes.subject = "subject.breaks";
  }

  if (!values.message) {
    codes.message = "message.missing";
  } else if (values.message.length > CONTACT_LIMITS.message) {
    codes.message = "message.long";
  }

  const errors: ContactErrors = {};
  for (const field of CONTACT_FIELDS) {
    const code = codes[field];
    if (code) errors[field] = contactErrorText(code, sayEnglish, "en");
  }

  return { values, errors, codes };
}

/**
 * Why the route refused a message that passed validation, or could not send
 * it. The route answers with the code and its English text; the form shows
 * `server.<code>` in the page's language.
 */
export type ContactServerCode =
  | "unreadable"
  | "fields"
  | "captchaMissing"
  | "unconfigured"
  | "captchaExpired"
  | "captchaFailed"
  | "sendFailed";

/** The English text of a refusal, as the route has always sent it. */
export function contactServerError(code: ContactServerCode): string {
  return contactServerText(code, sayEnglish);
}

/** The text of a refusal, in the language `say` speaks. */
export function contactServerText(code: ContactServerCode, say: ContactSay): string {
  return say(`server.${code}`, { email: CONTACT_EMAIL });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** What the translator found, as the mail needs it (lib/message-translate.ts). */
export type ContactTranslation =
  | { kind: "english" }
  | { kind: "translated"; language: string; subject: string; message: string }
  | { kind: "unavailable" };

/** The line above a translated message. */
export function translatedNotice(language: string): string {
  return `Translated from ${language} by AI. The original follows the translation.`;
}

/** The line above a message whose translation did not come back. */
export const TRANSLATION_UNAVAILABLE_NOTICE =
  "The AI translation was not available, so this is the message as it was sent.";

const SUBJECT_LIMIT = 200;

/**
 * Builds the mail that lands in the inbox. The sender's own address goes on
 * Reply-To (never on From, which must stay on the verified sending domain or
 * the mail is spoofing and gets filtered), so replying works normally.
 *
 * With no translation, or an English message, the mail is exactly what it
 * was before translation existed. A translated message puts the English
 * first and the original, unchanged, below it.
 */
export function formatContactEmail(
  values: ContactValues,
  translation?: ContactTranslation,
): {
  subject: string;
  text: string;
  html: string;
} {
  if (translation?.kind === "translated") return formatTranslatedEmail(values, translation);

  const subject = `[orinks.net] ${values.subject}`;
  const unavailable = translation?.kind === "unavailable";

  const text = [
    ...(unavailable ? [TRANSLATION_UNAVAILABLE_NOTICE, ""] : []),
    `From: ${values.name} <${values.email}>`,
    `Subject: ${values.subject}`,
    "",
    values.message,
    "",
    "--",
    "Sent from the contact form at https://orinks.net/contact",
  ].join("\n");

  const html = [
    ...(unavailable ? [`<p><em>${escapeHtml(TRANSLATION_UNAVAILABLE_NOTICE)}</em></p>`] : []),
    `<p><strong>From:</strong> ${escapeHtml(values.name)} &lt;${escapeHtml(values.email)}&gt;</p>`,
    `<p><strong>Subject:</strong> ${escapeHtml(values.subject)}</p>`,
    `<p>${escapeHtml(values.message).replaceAll("\n", "<br />")}</p>`,
    "<hr />",
    '<p>Sent from the contact form at <a href="https://orinks.net/contact">orinks.net/contact</a></p>',
  ].join("\n");

  return { subject, text, html };
}

function formatTranslatedEmail(
  values: ContactValues,
  translation: { language: string; subject: string; message: string },
): { subject: string; text: string; html: string } {
  const englishSubject = [...translation.subject.replace(/[\r\n]+/g, " ")].slice(0, SUBJECT_LIMIT).join("");
  const subject = `[orinks.net] ${englishSubject}`;
  const notice = translatedNotice(translation.language);
  const originalHeading = `Original, in ${translation.language}:`;

  const text = [
    notice,
    "",
    `From: ${values.name} <${values.email}>`,
    `Subject: ${englishSubject}`,
    "",
    translation.message,
    "",
    originalHeading,
    `Subject: ${values.subject}`,
    "",
    values.message,
    "",
    "--",
    "Sent from the contact form at https://orinks.net/contact",
  ].join("\n");

  const html = [
    `<p><em>${escapeHtml(notice)}</em></p>`,
    `<p><strong>From:</strong> ${escapeHtml(values.name)} &lt;${escapeHtml(values.email)}&gt;</p>`,
    `<p><strong>Subject:</strong> ${escapeHtml(englishSubject)}</p>`,
    `<p>${escapeHtml(translation.message).replaceAll("\n", "<br />")}</p>`,
    "<hr />",
    `<p><strong>${escapeHtml(originalHeading)}</strong></p>`,
    `<p><strong>Subject:</strong> ${escapeHtml(values.subject)}</p>`,
    `<p>${escapeHtml(values.message).replaceAll("\n", "<br />")}</p>`,
    "<hr />",
    '<p>Sent from the contact form at <a href="https://orinks.net/contact">orinks.net/contact</a></p>',
  ].join("\n");

  return { subject, text, html };
}
