"use client";

import { useSignIn } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { usePageT } from "@/components/i18n/PageMessages";
import { redirectUrlFrom, signInHref } from "@/lib/account-hrefs";
import { useReturnPath } from "@/lib/use-return-path";
import english from "@/messages/en/account.json";

type ClerkError = {
  code?: string;
  message?: string;
  longMessage?: string | null;
  errors?: ClerkError[];
};

/**
 * The error that names what went wrong. A failed call hands back Clerk's
 * response error: its own code is always "api_response_error", and the code
 * that says why ("form_code_incorrect", "verification_expired") is on the
 * first entry of its `errors`. A field error carries its code itself.
 */
function namedError(error: ClerkError): ClerkError {
  return error.code === "api_response_error" && error.errors?.[0] ? error.errors[0] : error;
}

/**
 * The words of an error from Clerk's API. Clerk writes them in English. On a
 * translated page, `translated` is Clerk's own translation of its errors,
 * by error code (the `unstable__errors` of the page's Clerk localization):
 * a code it covers is shown in the page's language, and any other error is
 * shown as `fallback`, in the page's language, rather than in English.
 */
export function clerkMessage(
  error: ClerkError | null | undefined,
  translated?: Record<string, string>,
  fallback = "",
): string {
  if (!error) {
    return "";
  }
  if (translated) {
    const code = namedError(error).code;
    const text = code ? translated[code] : undefined;
    // Clerk's templates such as {{length}} need values the error does not
    // carry; the plain fallback says less but says it in the right language.
    return text && !text.includes("{{") ? text : fallback;
  }
  return (error.longMessage || error.message || "").trim();
}

type AccountKey = keyof typeof english & string;

// The reset's own errors, in the site's words in every language. Clerk's
// language packs cover these codes unevenly, and some of their lines need
// values the error does not carry, which left a visitor with only "Could not
// reset the password."
const RESET_ERRORS: Record<string, AccountKey> = {
  form_code_incorrect: "forgot.error.codeIncorrect",
  verification_expired: "forgot.error.codeExpired",
  verification_failed: "forgot.error.tooManyCodes",
  too_many_requests: "forgot.error.tooManyRequests",
  form_identifier_not_found: "forgot.error.noAccount",
  form_param_format_invalid__email_address: "forgot.error.emailInvalid",
  form_password_length_too_long: "forgot.error.passwordLong",
  form_password_size_in_bytes_exceeded: "forgot.error.passwordLong",
  form_password_not_strong_enough: "forgot.error.passwordWeak",
  form_new_password_matches_current: "forgot.error.passwordSame",
};

/**
 * A reset error in the page's own words, or null for a code the page has no
 * line for. The shortest length comes from Clerk's English ("Passwords must
 * be 8 characters or more."), the only place the error carries it.
 */
export function resetErrorText(
  error: ClerkError | null | undefined,
  t: (key: AccountKey, values?: Record<string, string | number>) => string,
): string | null {
  const named = error ? namedError(error) : null;
  if (!named?.code) {
    return null;
  }
  if (named.code === "form_password_length_too_short") {
    const min = /\b(\d+)\b/.exec(named.longMessage || named.message || "")?.[1];
    return min ? t("forgot.error.passwordShort", { min: Number(min) }) : t("forgot.error.passwordShortPlain");
  }
  const key = RESET_ERRORS[named.code];
  return key ? t(key) : null;
}

type Step = "email" | "reset" | "secondFactor" | "success";
type SecondFactorStrategy = "totp" | "email_code" | "phone_code" | "backup_code";

const primaryButton =
  "inline-flex min-h-10 items-center rounded-md bg-action px-3 py-2 font-semibold text-white hover:bg-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButton =
  "inline-flex min-h-10 items-center rounded-md px-3 py-2 font-semibold text-action underline hover:text-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

function inputClass(invalid: boolean): string {
  return `mt-2 w-full rounded-md border bg-white px-3 py-3 text-ink focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 ${
    invalid ? "border-2 border-red-700" : "border-line-strong"
  }`;
}

function secondFactorStrategy(factors: { strategy: string }[] | undefined): SecondFactorStrategy | null {
  const set = new Set((factors ?? []).map((factor) => factor.strategy));
  if (set.has("totp")) {
    return "totp";
  }
  if (set.has("email_code")) {
    return "email_code";
  }
  if (set.has("phone_code")) {
    return "phone_code";
  }
  if (set.has("backup_code")) {
    return "backup_code";
  }
  return null;
}

export function ForgotPasswordForm({
  clerkErrors,
  home = "/",
}: {
  /** Clerk's translated errors, by code, on a translated page. */
  clerkErrors?: Record<string, string>;
  /** The home page in the page's language, where a reset with nowhere to return goes. */
  home?: string;
}) {
  const t = usePageT("account", english);
  const COPY = {
    title: t("forgot.title"),
    emailLabel: t("forgot.emailLabel"),
    sendCode: t("forgot.sendCode"),
    sending: t("forgot.sending"),
    signIn: t("forgot.signIn"),
    sentCode: (email: string) => t("forgot.sentCode", { email }),
    codeLabel: t("forgot.codeLabel"),
    passwordLabel: t("forgot.passwordLabel"),
    confirmLabel: t("forgot.confirmLabel"),
    setPassword: t("forgot.setPassword"),
    settingPassword: t("forgot.settingPassword"),
    resendCode: t("forgot.resendCode"),
    resent: t("forgot.resent"),
    successTitle: t("forgot.successTitle"),
    successBody: t("forgot.successBody"),
    continue: t("forgot.continue"),
    enterEmail: t("forgot.enterEmail"),
    enterCode: t("forgot.enterCode"),
    enterPassword: t("forgot.enterPassword"),
    mismatch: t("forgot.mismatch"),
    secondFactorTitle: t("forgot.secondFactorTitle"),
    verify: t("forgot.verify"),
    verifying: t("forgot.verifying"),
    couldNotReset: t("forgot.couldNotReset"),
  };
  // English pages show Clerk's own English; translated pages show the
  // page's line for the code, then Clerk's translation, then the plain line.
  const clerkText = (error: ClerkError | null | undefined) =>
    (clerkErrors && resetErrorText(error, t)) || clerkMessage(error, clerkErrors, COPY.couldNotReset);
  const { signIn, errors, fetchStatus } = useSignIn();
  const returnPath = useReturnPath();
  const afterReset = redirectUrlFrom(returnPath, home);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const skipInitialFocus = useRef(true);
  const ids = {
    email: useId(),
    code: useId(),
    password: useId(),
    confirm: useId(),
    mfa: useId(),
    emailError: useId(),
    codeError: useId(),
    passwordError: useId(),
    confirmError: useId(),
    mfaError: useId(),
  };

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [formError, setFormError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    code?: string;
    password?: string;
    confirm?: string;
    mfa?: string;
  }>({});
  const [errorKey, setErrorKey] = useState(0);
  // Counts errors shown; each one moves focus to the summary.
  const [summaryFocus, setSummaryFocus] = useState(0);

  const busy = fetchStatus === "fetching";

  useEffect(() => {
    if (skipInitialFocus.current) {
      skipInitialFocus.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (summaryFocus > 0) {
      summaryRef.current?.focus();
    }
  }, [summaryFocus]);

  function showError(message: string, fields: typeof fieldErrors = {}) {
    setStatusMessage("");
    setFormError(message);
    setFieldErrors(fields);
    setErrorKey((key) => key + 1);
    setSummaryFocus((count) => count + 1);
  }

  function clerkField(name: "identifier" | "code" | "password"): string {
    return clerkText(errors.fields[name]);
  }

  async function sendResetCode(identifier: string): Promise<string | null> {
    const created = await signIn.create({ identifier });
    if (created.error) {
      return clerkText(created.error) || clerkField("identifier") || COPY.couldNotReset;
    }
    const sent = await signIn.resetPasswordEmailCode.sendCode();
    if (sent.error) {
      return clerkText(sent.error) || COPY.couldNotReset;
    }
    return null;
  }

  async function onSendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const identifier = email.trim();
    if (!identifier) {
      showError("", { email: COPY.enterEmail });
      return;
    }
    setFormError("");
    setFieldErrors({});
    const error = await sendResetCode(identifier);
    if (error) {
      showError(error, clerkField("identifier") ? { email: clerkField("identifier") } : {});
      return;
    }
    setEmail(identifier);
    setStep("reset");
  }

  async function onResend() {
    setFormError("");
    const error = await sendResetCode(email);
    if (error) {
      showError(error);
      return;
    }
    setStatusMessage(COPY.resent);
    setErrorKey((key) => key + 1);
  }

  async function finishSignIn(): Promise<boolean> {
    if (signIn.status === "needs_second_factor") {
      const strategy = secondFactorStrategy(signIn.supportedSecondFactors);
      if (strategy === "email_code") {
        const sent = await signIn.mfa.sendEmailCode();
        if (sent.error) {
          showError(clerkText(sent.error) || COPY.couldNotReset);
          return false;
        }
      } else if (strategy === "phone_code") {
        const sent = await signIn.mfa.sendPhoneCode();
        if (sent.error) {
          showError(clerkText(sent.error) || COPY.couldNotReset);
          return false;
        }
      } else if (!strategy) {
        showError(COPY.couldNotReset);
        return false;
      }
      setFormError("");
      setFieldErrors({});
      setMfaCode("");
      setStep("secondFactor");
      return false;
    }
    if (signIn.status !== "complete") {
      showError(COPY.couldNotReset);
      return false;
    }
    const done = await signIn.finalize();
    if (done.error) {
      showError(clerkText(done.error) || COPY.couldNotReset);
      return false;
    }
    setFormError("");
    setFieldErrors({});
    setStep("success");
    return true;
  }

  async function onSetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields: typeof fieldErrors = {};
    if (!code.trim()) {
      fields.code = COPY.enterCode;
    }
    if (!password) {
      fields.password = COPY.enterPassword;
    }
    if (password && confirm !== password) {
      fields.confirm = COPY.mismatch;
    }
    if (Object.keys(fields).length > 0) {
      showError("", fields);
      return;
    }
    setFormError("");
    setFieldErrors({});
    setStatusMessage("");
    const verified = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (verified.error) {
      showError(clerkText(verified.error) || clerkField("code") || COPY.couldNotReset, {
        ...(clerkField("code") ? { code: clerkField("code") } : {}),
      });
      return;
    }
    const submitted = await signIn.resetPasswordEmailCode.submitPassword({
      password,
      signOutOfOtherSessions: true,
    });
    if (submitted.error) {
      showError(clerkText(submitted.error) || clerkField("password") || COPY.couldNotReset, {
        ...(clerkField("password") ? { password: clerkField("password") } : {}),
      });
      return;
    }
    await finishSignIn();
  }

  async function onVerifySecondFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaCode.trim()) {
      showError("", { mfa: COPY.enterCode });
      return;
    }
    setFormError("");
    setFieldErrors({});
    const strategy = secondFactorStrategy(signIn.supportedSecondFactors);
    const params = { code: mfaCode.trim() };
    let result: { error: { message?: string; longMessage?: string | null } | null };
    if (strategy === "totp") {
      result = await signIn.mfa.verifyTOTP(params);
    } else if (strategy === "email_code") {
      result = await signIn.mfa.verifyEmailCode(params);
    } else if (strategy === "phone_code") {
      result = await signIn.mfa.verifyPhoneCode(params);
    } else if (strategy === "backup_code") {
      result = await signIn.mfa.verifyBackupCode(params);
    } else {
      showError(COPY.couldNotReset);
      return;
    }
    if (result.error) {
      showError(clerkText(result.error) || clerkField("code") || COPY.couldNotReset);
      return;
    }
    await finishSignIn();
  }

  const heading =
    step === "reset"
      ? COPY.sentCode(email)
      : step === "secondFactor"
        ? COPY.secondFactorTitle
        : step === "success"
          ? COPY.successTitle
          : COPY.title;

  const identifierError = fieldErrors.email || clerkField("identifier");
  const codeError = fieldErrors.code;
  const passwordError = fieldErrors.password || clerkField("password");
  const confirmError = fieldErrors.confirm;
  const mfaError = fieldErrors.mfa;

  // One summary for every error, as the contact form has: a heading, then a
  // link to each field to fix. A form-wide line that only repeats a field's
  // own message, or the heading, is left out.
  const fieldProblems = (
    step === "email"
      ? [{ message: identifierError, target: ids.email }]
      : step === "reset"
        ? [
            { message: codeError, target: ids.code },
            { message: passwordError, target: ids.password },
            { message: confirmError, target: ids.confirm },
          ]
        : step === "secondFactor"
          ? [{ message: mfaError, target: ids.mfa }]
          : []
  ).filter((problem): problem is { message: string; target: string } => Boolean(problem.message));
  const summaryHeading = fieldProblems.length > 0 ? t.plural("forgot.problems", fieldProblems.length) : COPY.couldNotReset;
  const formLine =
    formError && formError !== summaryHeading && !fieldProblems.some((problem) => problem.message === formError)
      ? formError
      : "";
  const showSummary = Boolean(formError) || fieldProblems.length > 0;

  return (
    <>
      <header className="border-b border-line pb-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-action">orinks.net</p>
        <h1 className="max-w-4xl text-4xl font-bold text-ink sm:text-5xl" ref={headingRef} tabIndex={-1}>
          {heading}
        </h1>
      </header>
      <section className="py-8">
        {/* The outer element is only the focus target, with no role or name,
            so a screen reader reads the alert inside it rather than stopping
            at a label (the contact form's pattern). */}
        <div
          className={
            showSummary
              ? "mb-8 max-w-md rounded-lg focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2"
              : "sr-only"
          }
          ref={summaryRef}
          tabIndex={-1}
        >
          {showSummary ? (
            <div className="rounded-lg border-2 border-red-700 bg-red-50 p-5" key={errorKey} role="alert">
              <h2 className="text-xl font-bold text-red-900">{summaryHeading}</h2>
              {formLine ? <p className="mt-2 text-red-900">{formLine}</p> : null}
              {fieldProblems.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  {fieldProblems.map((problem) => (
                    <li key={problem.target}>
                      <a
                        className="inline-block py-1 font-semibold text-red-900 underline hover:no-underline focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2"
                        href={`#${problem.target}`}
                        onClick={(event) => {
                          event.preventDefault();
                          document.getElementById(problem.target)?.focus();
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
        {!showSummary && statusMessage ? (
          <p className="mb-6 text-slate-700" key={errorKey} role="status">
            {statusMessage}
          </p>
        ) : null}

        {step === "email" ? (
          <form className="max-w-md space-y-6" noValidate onSubmit={onSendCode}>
            <Field
              autoComplete="email"
              error={identifierError}
              errorId={ids.emailError}
              id={ids.email}
              label={COPY.emailLabel}
              name="email"
              onChange={setEmail}
              type="email"
              value={email}
            />
            <div className="flex flex-wrap gap-3">
              <button className={primaryButton} disabled={busy} type="submit">
                {busy ? COPY.sending : COPY.sendCode}
              </button>
            </div>
          </form>
        ) : null}

        {step === "reset" ? (
          <form className="max-w-md space-y-6" noValidate onSubmit={onSetPassword}>
            <Field
              autoComplete="one-time-code"
              error={codeError}
              errorId={ids.codeError}
              id={ids.code}
              label={COPY.codeLabel}
              name="code"
              onChange={setCode}
              value={code}
            />
            <Field
              autoComplete="new-password"
              error={passwordError}
              errorId={ids.passwordError}
              id={ids.password}
              label={COPY.passwordLabel}
              name="password"
              onChange={setPassword}
              type="password"
              value={password}
            />
            <Field
              autoComplete="new-password"
              error={confirmError}
              errorId={ids.confirmError}
              id={ids.confirm}
              label={COPY.confirmLabel}
              name="confirm"
              onChange={setConfirm}
              type="password"
              value={confirm}
            />
            <div className="flex flex-wrap gap-3">
              <button className={primaryButton} disabled={busy} type="submit">
                {busy ? COPY.settingPassword : COPY.setPassword}
              </button>
              <button className={secondaryButton} disabled={busy} onClick={onResend} type="button">
                {COPY.resendCode}
              </button>
            </div>
          </form>
        ) : null}

        {step === "secondFactor" ? (
          <form className="max-w-md space-y-6" noValidate onSubmit={onVerifySecondFactor}>
            <Field
              autoComplete="one-time-code"
              error={mfaError}
              errorId={ids.mfaError}
              id={ids.mfa}
              label={COPY.codeLabel}
              name="mfa-code"
              onChange={setMfaCode}
              value={mfaCode}
            />
            <div className="flex flex-wrap gap-3">
              <button className={primaryButton} disabled={busy} type="submit">
                {busy ? COPY.verifying : COPY.verify}
              </button>
            </div>
          </form>
        ) : null}

        {step === "success" ? (
          <div className="max-w-md space-y-6">
            <p className="text-slate-700">{COPY.successBody}</p>
            <p>
              <Link className={primaryButton} href={afterReset}>
                {COPY.continue}
              </Link>
            </p>
          </div>
        ) : (
          <p className="mt-8">
            <Link className={secondaryButton} href={signInHref(returnPath)}>
              {COPY.signIn}
            </Link>
          </p>
        )}
      </section>
    </>
  );
}

function Field({
  autoComplete,
  error,
  errorId,
  id,
  label,
  name,
  onChange,
  type = "text",
  value,
}: {
  autoComplete: string;
  error?: string;
  errorId: string;
  id: string;
  label: string;
  name: string;
  onChange: (value: string) => void;
  type?: string;
  value: string;
}) {
  const invalid = Boolean(error);
  return (
    <div>
      <label className="block font-semibold text-ink" htmlFor={id}>
        {label}
      </label>
      <input
        autoCapitalize="none"
        autoComplete={autoComplete}
        aria-describedby={invalid ? errorId : undefined}
        aria-invalid={invalid}
        className={inputClass(invalid)}
        id={id}
        name={name}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        type={type}
        value={value}
      />
      {error ? (
        <p className="mt-2 text-red-800" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
