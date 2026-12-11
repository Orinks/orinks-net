"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  CONTACT_EMAIL,
  CONTACT_FIELDS,
  CONTACT_LIMITS,
  contactErrorText,
  contactServerText,
  type ContactErrorCodes,
  type ContactField,
  type ContactSay,
  type ContactServerCode,
  type ContactValues,
  validateContactSubmission,
} from "@/lib/contact";
import { usePageT } from "@/components/i18n/PageMessages";
import { loadTurnstileScript } from "@/components/turnstile";
import { pluralKey } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";
import { localeHref } from "@/lib/i18n/pages";
import englishContact from "@/messages/en/contact.json";

type Status = "idle" | "submitting" | "sent";

/**
 * What the summary says besides the field errors: a message key of the
 * `contact` namespace, or a refusal code from the route.
 */
type FormError = { key: string } | { server: ContactServerCode } | null;

const CAPTCHA_REQUIRED: FormError = { key: "captcha.required" };

const SERVER_CODES: readonly ContactServerCode[] = [
  "unreadable",
  "fields",
  "captchaMissing",
  "unconfigured",
  "captchaExpired",
  "captchaFailed",
  "sendFailed",
];

const EMPTY_VALUES: ContactValues = { name: "", email: "", subject: "", message: "" };

/**
 * Turnstile's code for each translated language. English is left out on
 * purpose: the English page has always let Turnstile follow the browser.
 */
const CAPTCHA_LANGUAGE: Partial<Record<Locale, string>> = {
  es: "es-es",
  fr: "fr-fr",
  de: "de-de",
  "pt-br": "pt-br",
  it: "it-it",
  ru: "ru-ru",
  pl: "pl-pl",
  "zh-cn": "zh-cn",
  ja: "ja-jp",
  tr: "tr-tr",
  vi: "vi-vn",
};

export function ContactForm({ siteKey }: { siteKey: string }) {
  const t = usePageT("contact", englishContact);
  // Keys built from a field name or a code; the message files hold them all.
  const m = t as unknown as ContactSay;
  const lang = t.lang;
  const captchaLanguage = CAPTCHA_LANGUAGE[t.locale];
  const [values, setValues] = useState<ContactValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<ContactErrorCodes>({});
  const [formError, setFormError] = useState<FormError>(null);
  const [status, setStatus] = useState<Status>("idle");
  // Until the first submit, typing must never raise an error underneath the
  // cursor. Afterwards, errors clear as they are fixed.
  const [hasSubmitted, setHasSubmitted] = useState(false);
  // Bumped on every submit so the summary's alert element remounts. Without
  // it, two identical failures in a row leave the node in place and the alert
  // never fires a second time.
  const [attempt, setAttempt] = useState(0);

  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaBroken, setCaptchaBroken] = useState(false);
  // Cloudflare hands the reason to error-callback. Surfacing it turns "it
  // doesn't work" into a specific, lookup-able fault — 110200 is a hostname
  // that is not on the widget, 110100 a bad sitekey, 300xxx a network fault.
  const [captchaErrorCode, setCaptchaErrorCode] = useState("");

  const baseId = useId();
  const fieldId = (field: ContactField) => `${baseId}-${field}`;
  const errorId = (field: ContactField) => `${baseId}-${field}-error`;
  const hintId = (field: ContactField) => `${baseId}-${field}-hint`;
  const captchaGroupId = `${baseId}-captcha`;

  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const captchaRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        // Strict Mode runs effects twice; without this guard the second pass
        // stacks a duplicate checkbox on the page.
        if (cancelled || widgetIdRef.current || !captchaRef.current || !window.turnstile) {
          return;
        }

        widgetIdRef.current = window.turnstile.render(captchaRef.current, {
          callback: (token) => {
            setCaptchaToken(token);
            setCaptchaBroken(false);
            // Retract "tick the box" the moment they tick the box, or the
            // summary sits there telling them to do what they just did.
            setFormError((current) => (current === CAPTCHA_REQUIRED ? null : current));
          },
          "error-callback": (code?: string) => {
            setCaptchaToken("");
            setCaptchaBroken(true);
            setCaptchaErrorCode(code ?? "");
            console.error(`Turnstile error-callback: ${code ?? "(no code given)"}`);
          },
          // Tokens die after five minutes, which a long message can outlast.
          "expired-callback": () => setCaptchaToken(""),
          ...(captchaLanguage ? { language: captchaLanguage } : {}),
          sitekey: siteKey,
          // `normal` is a fixed 300px wide and overflows a 320px viewport once
          // the page padding and this panel's own padding are taken out.
          size: "compact",
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCaptchaBroken(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [siteKey, captchaLanguage]);

  /** Every send spends the token, so the widget has to start over each time. */
  const resetCaptcha = useCallback(() => {
    setCaptchaToken("");

    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, []);

  function update(field: ContactField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));

    if (hasSubmitted) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  }

  function focusTarget(id: string) {
    document.getElementById(id)?.focus();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // aria-disabled does not stop activation the way `disabled` would, so the
    // in-flight guard lives here instead.
    if (status === "submitting") {
      return;
    }

    setHasSubmitted(true);
    setAttempt((count) => count + 1);
    setFormError(null);

    const { codes: found } = validateContactSubmission(values);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      // Focus lands on the summary so the count and the reasons are read out
      // before anything else, and every problem is one link away.
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    if (!captchaToken) {
      setFormError(captchaBroken ? { key: "captcha.brokenCannotSend" } : CAPTCHA_REQUIRED);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    setStatus("submitting");

    try {
      const response = await fetch("/api/contact", {
        body: JSON.stringify({ ...values, turnstileToken: captchaToken }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        code?: string;
        fieldCodes?: ContactErrorCodes;
        ok?: boolean;
      };

      if (response.ok && payload.ok) {
        setStatus("sent");
        requestAnimationFrame(() => successRef.current?.focus());
        return;
      }

      setStatus("idle");
      resetCaptcha();

      if (payload.fieldCodes) {
        setErrors(payload.fieldCodes);
      }

      const code = SERVER_CODES.find((known) => known === payload.code);
      setFormError(code ? { server: code } : { key: "send.failed" });
      requestAnimationFrame(() => summaryRef.current?.focus());
    } catch {
      setStatus("idle");
      resetCaptcha();
      setFormError({ key: "send.dropped" });
      requestAnimationFrame(() => summaryRef.current?.focus());
    }
  }

  if (status === "sent") {
    return (
      <div
        className="max-w-2xl rounded-lg border border-line bg-soft-green p-6 focus:outline focus:outline-4 focus:outline-offset-2 focus:outline-action"
        ref={successRef}
        // Announces the whole panel. A focus move alone reads only the
        // heading, which leaves out where the reply is going.
        role="status"
        tabIndex={-1}
      >
        <h2 className="text-2xl font-bold text-ink">{m("sent.heading")}</h2>
        <p className="mt-3 text-slate-700">{m("sent.body")}</p>
        <p className="mt-3">
          <a className="font-semibold text-action underline hover:no-underline" href={localeHref(t.locale, "/contact").href}>
            {m("sent.another")}
          </a>
        </p>
      </div>
    );
  }

  // Captcha trouble is presented exactly like a field problem: counted in the
  // heading, and a link that lands you on the thing to fix.
  const captchaProblem = formError === CAPTCHA_REQUIRED;
  const errorText = (field: ContactField) => {
    const code = errors[field];
    return code ? contactErrorText(code, m, lang) : "";
  };
  const formErrorText = !formError
    ? ""
    : "server" in formError
      ? contactServerText(formError.server, m)
      : m(formError.key, { email: CONTACT_EMAIL });
  const problems = [
    ...CONTACT_FIELDS.filter((field) => errors[field]).map((field) => ({
      key: field as string,
      message: errorText(field),
      targetId: fieldId(field),
    })),
    ...(captchaProblem
      ? [{ key: "captcha", message: formErrorText, targetId: captchaGroupId }]
      : []),
  ];
  const showSummary = problems.length > 0 || Boolean(formError);

  return (
    // method="post" so a hydration failure yields an honest 405 rather than a
    // native GET that puts the whole message in the URL and browser history.
    <form className="max-w-2xl" method="post" noValidate onSubmit={handleSubmit}>
      {/* Outer element is the focus target only: deliberately no role and no
          accessible name, because naming it makes NVDA announce the name and
          stop without ever reading the list. */}
      <div
        className={
          showSummary
            ? "mb-8 rounded-lg focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2"
            : "sr-only"
        }
        ref={summaryRef}
        tabIndex={-1}
      >
        {showSummary ? (
          <div
            className="rounded-lg border-2 border-red-700 bg-red-50 p-5"
            key={attempt}
            role="alert"
          >
            <h2 className="text-xl font-bold text-red-900">
              {problems.length > 0
                ? m(pluralKey("summary.problems", problems.length, lang), { count: problems.length })
                : m("summary.notSent")}
            </h2>
            {formError && !captchaProblem ? <p className="mt-2 text-red-900">{formErrorText}</p> : null}
            {problems.length > 0 ? (
              <ul className="mt-3 list-disc space-y-1 pl-5">
                {problems.map((problem) => (
                  <li key={problem.key}>
                    <a
                      className="inline-block py-1 font-semibold text-red-900 underline hover:no-underline focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2"
                      href={`#${problem.targetId}`}
                      onClick={(event) => {
                        event.preventDefault();
                        focusTarget(problem.targetId);
                      }}
                    >
                      {problem.message}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-6">
        {CONTACT_FIELDS.map((field) => {
          const invalid = Boolean(errors[field]);
          const shared = {
            "aria-describedby": [hintId(field), invalid ? errorId(field) : null]
              .filter(Boolean)
              .join(" "),
            "aria-invalid": invalid,
            className: `mt-2 w-full rounded-md border bg-white px-3 py-3 text-ink focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 ${
              invalid ? "border-2 border-red-700" : "border-line-strong"
            }`,
            id: fieldId(field),
            name: field,
            // No maxLength: it truncates a long paste silently, with no event
            // for a screen reader to announce. Submit validation catches it
            // and can actually say so.
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              update(field, event.target.value),
            required: true,
            value: values[field],
          };

          return (
            <div key={field}>
              <label className="block font-semibold text-ink" htmlFor={fieldId(field)}>
                {m(`field.${field}.label`)}
              </label>
              <p className="mt-1 text-sm text-slate-700" id={hintId(field)}>
                {/* Visible for sighted users, hidden from the description:
                    the native required state already says this out loud. */}
                <span aria-hidden="true">{`${m("field.required")} `}</span>
                {m(`field.${field}.hint`, field === "message" ? { limit: CONTACT_LIMITS.message } : undefined)}
              </p>
              {field === "message" ? (
                <textarea {...shared} rows={8} />
              ) : (
                <input
                  {...shared}
                  autoComplete={field === "name" ? "name" : field === "email" ? "email" : "off"}
                  type={field === "email" ? "email" : "text"}
                />
              )}
              {invalid ? (
                <p className="mt-2 font-semibold text-red-900" id={errorId(field)}>
                  {/* Seam between the hint and the problem, which otherwise
                      run together as one sentence. */}
                  <span className="sr-only">{`${m("field.errorPrefix")} `}</span>
                  {errorText(field)}
                </p>
              ) : null}
            </div>
          );
        })}

        {/* The widget labels itself, so there is no heading or prose here.
            The role and label exist only so the error summary has a focus
            target that announces something when it jumps here — aria-label on
            a role-less div is not reliably exposed. */}
        <div aria-label={m("captcha.label")} id={captchaGroupId} role="group" tabIndex={-1}>
          <div className="overflow-x-auto" ref={captchaRef} />
          {captchaBroken ? (
            <p className="mt-3 font-semibold text-red-900">
              {m("captcha.broken", { email: CONTACT_EMAIL })}
              {captchaErrorCode ? ` ${m("captcha.errorCode", { code: captchaErrorCode })}` : null}
            </p>
          ) : null}
        </div>

        <div>
          <button
            aria-disabled={status === "submitting"}
            className="rounded-md bg-action px-5 py-3 font-semibold text-white hover:bg-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-500"
            type="submit"
          >
            {status === "submitting" ? m("button.sending") : m("button.send")}
          </button>
        </div>
      </div>

      {/* Only the in-flight state lives here. The finished states move focus
          instead, so nothing is announced twice. */}
      <p aria-live="polite" className="sr-only" role="status">
        {status === "submitting" ? m("status.sending") : ""}
      </p>
    </form>
  );
}
