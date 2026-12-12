"use client";

import { useUser } from "@clerk/nextjs";
import { useAction, useQuery } from "convex/react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AccountControls } from "@/components/AccountControls";
import { useClientT } from "@/components/i18n/ClientMessages";
import { TURNSTILE_LANGUAGE, loadTurnstileScript } from "@/components/turnstile";
import { api } from "@/convex/_generated/api";
import {
  PROVINCE_OPTIONS,
  STATE_OPTIONS,
  validateSuggestion,
  type ListedStation,
} from "@/convex/freightFateStationRules";
import type { ListedOutcome } from "@/convex/freightFateStationVetting";
import { localeHref } from "@/lib/i18n/pages";
import { StationListPicker, stationLabel } from "./station-list-picker";
import { reasonText, sentText, useStationText, type StationText } from "./station-text";

type Kind = "terrestrial" | "web";
type Field = "kind" | "name" | "streamUrl" | "callSign" | "state" | "city" | "frequency" | "genre" | "note";
type Values = Record<Exclude<Field, "kind">, string> & { kind: Kind | "" };
// What an error can point at: a field, or the first station in the picker.
type Target = Field | "picks";

const EMPTY: Values = {
  kind: "", name: "", streamUrl: "", callSign: "", state: "", city: "", frequency: "", genre: "", note: "",
};

// Which field a refusal belongs to, so the summary link lands on it. The
// stream checks (stream_*, duplicate_*, already_declined) are about the stream
// address; anything else (limits, sign-in, a dropped connection) is about no
// field, and is shown as plain text with nothing marked invalid.
const REASON_FIELD: Record<string, Field> = {
  invalid_kind: "kind",
  invalid_name: "name",
  name_too_long: "name",
  invalid_stream_url: "streamUrl",
  invalid_call_sign: "callSign",
  invalid_state: "state",
  invalid_frequency: "frequency",
  city_too_long: "city",
  genre_too_long: "genre",
  note_too_long: "note",
};

function fieldForReason(reason: string): Field | null {
  if (REASON_FIELD[reason]) return REASON_FIELD[reason];
  if (/^(stream_|duplicate_|already_declined)/.test(reason)) return "streamUrl";
  return null;
}

const TERRESTRIAL_FIELDS: Field[] = ["callSign", "state", "city", "frequency"];

const LABELS = {
  name: "field.name",
  streamUrl: "field.streamUrl",
  callSign: "field.callSign",
  state: "field.state",
  city: "field.city",
  frequency: "field.frequency",
  genre: "field.genre",
  note: "field.note",
} as const satisfies Record<Exclude<Field, "kind">, string>;

const HINTS = {
  streamUrl: "hint.streamUrl",
  callSign: "hint.callSign",
  frequency: "hint.frequency",
  genre: "hint.genre",
  note: "hint.note",
} as const satisfies Partial<Record<Field, string>>;

// Shown after the field, so Tab reaches the field before the link.
function afterField(field: Field, t: StationText) {
  if (field !== "streamUrl") return null;
  return (
    <p className="mt-2 text-sm text-slate-700">
      <a
        className="font-semibold text-action underline hover:no-underline"
        href="https://streamurl.link/"
        rel="noopener noreferrer"
        target="_blank"
      >
        {t("findStream")}
      </a>
    </p>
  );
}

const OPTIONAL: Field[] = ["city", "frequency", "genre", "note"];

const input =
  "mt-2 w-full rounded-md border bg-white px-3 py-3 text-ink focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2";

/** The online setup page, in the page's language when it has one. */
function useSetupLink() {
  const shell = useClientT();
  const target = localeHref(shell.locale, "/freight-fate/online/setup");
  return function SetupLink(label: React.ReactNode) {
    return (
      <Link className="font-semibold text-action underline" href={target.href}>
        {target.english && typeof label === "string" ? shell("inEnglish", { label }) : label}
      </Link>
    );
  };
}

export function StationSuggestionClient({ siteKey }: { siteKey?: string }) {
  const t = useStationText();
  const setup = useSetupLink();
  const { isLoaded, isSignedIn } = useUser();
  const driver = useQuery(api.freightFate.getMyDriver, isSignedIn ? {} : "skip");
  const anonymousOpen = useQuery(api.freightFateStations.anonymousSuggestionsOpen, siteKey ? {} : "skip");

  if (!isLoaded || (isSignedIn && driver === undefined) || (siteKey && anonymousOpen === undefined)) {
    return <p role="status">{t("loading")}</p>;
  }
  // Without a driver, the human check stands in for signing in.
  if (!driver && siteKey && anonymousOpen) {
    return (
      <>
        <div className="mb-8 max-w-2xl space-y-3">
          {isSignedIn ? (
            <p className="text-slate-700">{t.rich("driver.connectFirst", { setup })}</p>
          ) : (
            <>
              <p className="text-slate-700">{t("driver.signInFirst")}</p>
              <AccountControls />
            </>
          )}
        </div>
        <StationSuggestionForm siteKey={siteKey} />
      </>
    );
  }
  if (!isSignedIn) {
    return (
      <div className="max-w-2xl space-y-4">
        <h2 className="text-2xl font-bold text-ink">{t("signIn.title")}</h2>
        <p className="text-slate-700">{t("signIn.body")}</p>
        <AccountControls />
      </div>
    );
  }
  if (!driver) {
    return (
      <div className="max-w-2xl space-y-4">
        <h2 className="text-2xl font-bold text-ink">{t("setup.title")}</h2>
        <p className="text-slate-700">{t.rich("setup.body", { setup })}</p>
      </div>
    );
  }
  return <StationSuggestionForm />;
}

function StationSuggestionForm({ siteKey }: { siteKey?: string }) {
  const t = useStationText();
  const suggestSignedIn = useAction(api.freightFateStationVetting.suggestStationSignedIn);
  const suggestAnonymous = useAction(api.freightFateStationVetting.suggestStationAnonymous);
  const suggestListedSignedIn = useAction(api.freightFateStationVetting.suggestListedStationsSignedIn);
  const suggestListedAnonymous = useAction(api.freightFateStationVetting.suggestListedStationsAnonymous);
  const captcha = useHumanCheck(siteKey, TURNSTILE_LANGUAGE[t.locale]);
  const [values, setValues] = useState<Values>(EMPTY);
  const [problem, setProblem] = useState<{ field: Target | null; message: React.ReactNode } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"idle" | "checking" | "sent">("idle");
  const [sentMessage, setSentMessage] = useState<React.ReactNode>("");
  // A playlist of several stations: what it lists, how many may go today,
  // which are ticked, and how each picked one fared once sent.
  const [list, setList] = useState<{ stations: ListedStation[]; limit: number } | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [results, setResults] = useState<ListedOutcome[] | null>(null);

  const baseId = useId();
  const fieldId = (field: Target) => `${baseId}-${field}`;
  const checkboxId = (index: number) => (index === 0 ? fieldId("picks") : `${fieldId("picks")}-${index}`);
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === "sent") successRef.current?.focus();
  }, [status]);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    // A different address, or an AM/FM station, is no longer this playlist.
    if (list && (field === "streamUrl" || field === "kind")) {
      setList(null);
      setPicked([]);
    }
    // Switching to online only removes the broadcast fields, so an error on
    // one of them would point at nothing.
    if (problem && (problem.field === field || (field === "kind" && problem.field && TERRESTRIAL_FIELDS.includes(problem.field as Field)))) {
      setProblem(null);
    }
  }

  function showProblem(field: Target | null, message: React.ReactNode) {
    setProblem({ field, message });
    setAttempt((count) => count + 1);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  // A refusal from the server or the shared rules carries its reason; the
  // page says it in its own language, or in the server's marked English.
  function fail(reason: string, message: string) {
    showProblem(fieldForReason(reason), reasonText(t, "refusal", reason) ?? <span lang="en">{message}</span>);
  }

  // The page's own human-check lines. They skip the server's reason: its
  // line asks for a checkbox that, when the check could not load, is not there.
  function humanCheckMissing() {
    showProblem(null, captcha.broken ? t("problem.humanCheckBroken") : t("problem.humanCheck"));
  }

  async function sendPicks() {
    if (!list) return;
    if (picked.length === 0) {
      showProblem("picks", t("problem.choosePicks"));
      return;
    }
    if (siteKey && !captcha.token) {
      humanCheckMissing();
      return;
    }
    setProblem(null);
    setStatus("checking");
    const stations = [...picked].sort((a, b) => a - b).map((index) => list.stations[index]);
    const shared = { stations, genre: values.genre, note: values.note };
    try {
      const result = siteKey
        ? await suggestListedAnonymous({ ...shared, turnstileToken: captcha.token })
        : await suggestListedSignedIn(shared);
      if (result.ok) {
        setResults(result.results);
        setStatus("sent");
        return;
      }
      setStatus("idle");
      captcha.reset();
      fail(result.reason, result.message);
    } catch {
      setStatus("idle");
      captcha.reset();
      fail("unreachable", t("problem.unreachable"));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "checking") return;
    if (list) {
      await sendPicks();
      return;
    }
    const form = values.kind === "web"
      ? { kind: "web", name: values.name, streamUrl: values.streamUrl, genre: values.genre, note: values.note }
      : values;
    // An online station's missing name is left to the server: a playlist of
    // several stations needs none, and opens the picker instead.
    const checked = validateSuggestion(values.kind === "web" && !values.name.trim() ? { ...form, name: "unnamed" } : form);
    if (!checked.ok) {
      fail(checked.reason, checked.message);
      return;
    }
    if (siteKey && !captcha.token) {
      humanCheckMissing();
      return;
    }
    setProblem(null);
    setStatus("checking");
    try {
      const result = siteKey
        ? await suggestAnonymous({ ...(form as Record<string, string>), turnstileToken: captcha.token })
        : await suggestSignedIn(form as Record<string, string>);
      if (result.ok) {
        setSentMessage(sentText(t, result.message) ?? <span lang="en">{result.message}</span>);
        setStatus("sent");
        return;
      }
      setStatus("idle");
      // That send spent the token either way; the checkbox starts over.
      captcha.reset();
      if ("stations" in result) {
        setList({ stations: result.stations, limit: Math.min(result.remaining, result.stations.length) });
        setPicked([]);
        setProblem(null);
        requestAnimationFrame(() => pickerRef.current?.focus());
        return;
      }
      fail(result.reason, result.message);
    } catch {
      setStatus("idle");
      captcha.reset();
      fail("unreachable", t("problem.unreachable"));
    }
  }

  // The form again, from the start, in this page's language.
  const another = localeHref(t.locale, "/freight-fate/suggest-a-station").href;

  if (status === "sent" && results) {
    const sent = results.filter((outcome) => outcome.ok).length;
    return (
      <div
        className="max-w-2xl rounded-lg border border-line bg-soft-green p-6 focus:outline focus:outline-4 focus:outline-offset-2 focus:outline-action"
        ref={successRef}
        role="status"
        tabIndex={-1}
      >
        <h2 className="text-2xl font-bold text-ink">
          {sent === 0
            ? t("results.noneSent")
            : sent === results.length
              ? t.plural("results.allSent", sent)
              : t.plural("results.someSent", results.length, { sent })}
        </h2>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-slate-700">
          {results.map((outcome) => (
            <li className="break-all" key={outcome.streamUrl}>
              {/* With every one sent, the heading already says so. */}
              {sent === results.length
                ? stationLabel(outcome)
                : t("results.line", {
                    station: stationLabel(outcome),
                    outcome: outcome.ok
                      ? t("outcome.sent")
                      : (reasonText(t, "outcome", outcome.reason ?? "") ?? t("outcome.notSent")),
                  })}
            </li>
          ))}
        </ul>
        <p className="mt-3">
          <a className="font-semibold text-action underline hover:no-underline" href={another}>
            {t("sent.another")}
          </a>
        </p>
      </div>
    );
  }

  if (status === "sent") {
    return (
      <div
        className="max-w-2xl rounded-lg border border-line bg-soft-green p-6 focus:outline focus:outline-4 focus:outline-offset-2 focus:outline-action"
        ref={successRef}
        role="status"
        tabIndex={-1}
      >
        <h2 className="text-2xl font-bold text-ink">{t("sent.title")}</h2>
        <p className="mt-3 text-slate-700">{sentMessage}</p>
        <p className="mt-3">
          <a className="font-semibold text-action underline hover:no-underline" href={another}>
            {t("sent.another")}
          </a>
        </p>
      </div>
    );
  }

  const textField = (field: Exclude<Field, "kind" | "state">, multiline = false) => {
    const invalid = problem?.field === field;
    const hintKey = HINTS[field as keyof typeof HINTS] as (typeof HINTS)[keyof typeof HINTS] | undefined;
    const hint = hintKey ? t(hintKey) : undefined;
    const describedBy = [hint ? `${fieldId(field)}-hint` : null, invalid ? `${fieldId(field)}-error` : null]
      .filter(Boolean)
      .join(" ");
    const shared = {
      "aria-describedby": describedBy || undefined,
      "aria-invalid": invalid,
      className: `${input} ${invalid ? "border-2 border-red-700" : "border-line-strong"}`,
      id: fieldId(field),
      name: field,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(field, event.target.value),
      required: !OPTIONAL.includes(field),
      value: values[field],
    };
    return (
      <div>
        <label className="block font-semibold text-ink" htmlFor={fieldId(field)}>
          {t(LABELS[field])}
          {OPTIONAL.includes(field) ? <span className="font-normal text-slate-700"> {t("form.optional")}</span> : null}
        </label>
        {hint ? (
          <p className="mt-1 text-sm text-slate-700" id={`${fieldId(field)}-hint`}>
            {hint}
          </p>
        ) : null}
        {multiline ? (
          <textarea {...shared} rows={4} />
        ) : (
          <input {...shared} autoComplete="off" type={field === "streamUrl" ? "url" : "text"} />
        )}
        {invalid ? (
          <p className="mt-2 font-semibold text-red-900" id={`${fieldId(field)}-error`}>
            <span className="sr-only">{t("form.errorLabel")} </span>
            {problem.message}
          </p>
        ) : null}
        {afterField(field, t)}
      </div>
    );
  };

  const kindInvalid = problem?.field === "kind";
  const stateInvalid = problem?.field === "state";

  return (
    <form className="max-w-2xl" method="post" noValidate onSubmit={handleSubmit}>
      {/* The focus target carries no role or name, so NVDA reads the alert's
          content instead of stopping at a label (the contact form's lesson). */}
      <div
        className={problem ? "mb-8 rounded-lg focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2" : "sr-only"}
        ref={summaryRef}
        tabIndex={-1}
      >
        {problem ? (
          <div className="rounded-lg border-2 border-red-700 bg-red-50 p-5" key={attempt} role="alert">
            <h2 className="text-xl font-bold text-red-900">{t("form.notSent")}</h2>
            <p className="mt-2">
              {problem.field === null ? (
                <span className="font-semibold text-red-900">{problem.message}</span>
              ) : (
              <a
                className="inline-block py-1 font-semibold text-red-900 underline hover:no-underline focus:outline-none focus:ring-4 focus:ring-red-700 focus:ring-offset-2"
                href={`#${fieldId(problem.field)}`}
                onClick={(event) => {
                  event.preventDefault();
                  document.getElementById(fieldId(problem.field!))?.focus();
                }}
              >
                {problem.message}
              </a>
              )}
            </p>
          </div>
        ) : null}
      </div>

      <div className="space-y-6">
        <fieldset
          aria-describedby={kindInvalid ? `${fieldId("kind")}-error` : undefined}
          id={fieldId("kind")}
          tabIndex={-1}
        >
          <legend className="font-semibold text-ink">{t("kind.legend")}</legend>
          {(
            [
              ["terrestrial", t("kind.terrestrial")],
              ["web", t("kind.web")],
            ] as const
          ).map(([kind, label]) => (
            <label className="mt-3 flex items-center gap-3" key={kind}>
              <input
                aria-describedby={kindInvalid ? `${fieldId("kind")}-error` : undefined}
                checked={values.kind === kind}
                className="h-5 w-5 focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2"
                name="kind"
                onChange={() => update("kind", kind)}
                required
                type="radio"
                value={kind}
              />
              {label}
            </label>
          ))}
          {kindInvalid ? (
            <p className="mt-2 font-semibold text-red-900" id={`${fieldId("kind")}-error`}>
              <span className="sr-only">{t("form.errorLabel")} </span>
              {problem.message}
            </p>
          ) : null}
        </fieldset>

        {/* The picked stations carry their own names. */}
        {list ? null : textField("name")}
        {textField("streamUrl")}
        {list ? (
          <StationListPicker
            checkboxId={checkboxId}
            error={problem?.field === "picks" ? problem.message : undefined}
            headingRef={pickerRef}
            limit={list.limit}
            onChange={(next) => {
              setPicked(next);
              if (problem?.field === "picks") setProblem(null);
            }}
            picked={picked}
            stations={list.stations}
          />
        ) : null}

        {values.kind === "terrestrial" ? (
          <>
            {textField("callSign")}
            <div>
              <label className="block font-semibold text-ink" htmlFor={fieldId("state")}>
                {t(LABELS.state)}
              </label>
              <select
                aria-describedby={stateInvalid ? `${fieldId("state")}-error` : undefined}
                aria-invalid={stateInvalid}
                className={`${input} ${stateInvalid ? "border-2 border-red-700" : "border-line-strong"}`}
                id={fieldId("state")}
                name="state"
                onChange={(event) => update("state", event.target.value)}
                required
                value={values.state}
              >
                <option value="">{t("state.choose")}</option>
                <optgroup label={t("state.us")}>
                  {STATE_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("state.canada")}>
                  {PROVINCE_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              {stateInvalid ? (
                <p className="mt-2 font-semibold text-red-900" id={`${fieldId("state")}-error`}>
                  <span className="sr-only">{t("form.errorLabel")} </span>
                  {problem.message}
                </p>
              ) : null}
            </div>
            {textField("city")}
            {textField("frequency")}
          </>
        ) : null}

        {textField("genre")}
        {textField("note", true)}

        {siteKey ? (
          // The widget labels itself; the group gives the error summary
          // something to name when it is the thing to fix.
          <div aria-label={t("humanCheck.label")} id={`${baseId}-human`} role="group" tabIndex={-1}>
            <div className="overflow-x-auto" ref={captcha.containerRef} />
            {/* Present from the start, so the line is announced once when the
                check fails to load. */}
            <p className={captcha.broken ? "mt-3 font-semibold text-red-900" : "sr-only"} role="status">
              {captcha.broken ? t("humanCheck.broken") : ""}
            </p>
          </div>
        ) : null}

        <div>
          <button
            aria-disabled={status === "checking"}
            className="rounded-md bg-action px-5 py-3 font-semibold text-white hover:bg-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-500"
            type="submit"
          >
            {status === "checking"
              ? t("button.checking")
              : list
                ? picked.length === 0
                  ? t("button.sendStations")
                  : t.plural("button.sendCount", picked.length)
                : t("button.send")}
          </button>
        </div>
      </div>

      <p aria-live="polite" className="sr-only" role="status">
        {status === "checking" ? t("status.checking") : ""}
      </p>
    </form>
  );
}

/** Cloudflare's checkbox, for a visitor with no driver to sign in with. */
function useHumanCheck(siteKey: string | undefined, language: string | undefined) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    loadTurnstileScript()
      .then(() => {
        // Strict Mode runs effects twice; the guard keeps one checkbox.
        if (cancelled || widgetRef.current || !containerRef.current || !window.turnstile) return;
        widgetRef.current = window.turnstile.render(containerRef.current, {
          callback: (value) => {
            setToken(value);
            setBroken(false);
          },
          "error-callback": () => {
            setToken("");
            setBroken(true);
          },
          "expired-callback": () => setToken(""),
          // On a translated page the checkbox's own words follow the page.
          // English pages keep Turnstile's default, the browser's language.
          ...(language ? { language } : {}),
          sitekey: siteKey,
          size: "compact",
        });
      })
      .catch(() => {
        if (!cancelled) setBroken(true);
      });
    return () => {
      cancelled = true;
    };
  }, [siteKey, language]);

  // Every send spends the token, so the checkbox starts over after a refusal.
  const reset = useCallback(() => {
    setToken("");
    if (widgetRef.current && window.turnstile) window.turnstile.reset(widgetRef.current);
  }, []);

  return { containerRef, token, broken, reset };
}
