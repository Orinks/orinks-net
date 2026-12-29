"use client";

import { useUser } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AccountControls } from "@/components/AccountControls";
import { usePageT } from "@/components/i18n/PageMessages";
import { Section } from "@/components/Section";
import { api } from "@/convex/_generated/api";
import {
  BLOCKED_ERROR,
  LETTERS_ERROR,
  NAME_RULES_HREF,
  TAKEN_ERROR,
  validateDriverName,
} from "@/lib/freight-fate-driver-name";
import { localeHref } from "@/lib/i18n/pages";
import english from "@/messages/en/connect.json";
import onlineEnglish from "@/messages/en/online.json";
import { FREIGHT_FATE, PLAYER_NAME_ERRORS, validatePlayerName, type PlayerNameError } from "./names";

/** Whose name the field asks for: a Hearken game's player, or a Freight Fate driver. */
export type NameKind = "player" | "driver";

type NameErrorKind = PlayerNameError["kind"];

type ClaimResult =
  | { ok: true; game: string }
  | {
      ok: false;
      code: "not_signed_in" | "unknown_code" | "rate_limited" | "too_many_computers" | "name_taken";
    }
  | { ok: false; code: "name_needed"; game: string }
  | { ok: false; code: "name_rejected"; reason: "blocked" | "needs_letters" };

export type ClaimFn = (input: { userCode: string; displayName?: string; label?: string }) => Promise<ClaimResult>;

// The setup page lists the account's Freight Fate computers.
const SETUP_HREF = "/freight-fate/online/setup";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-action-dark";

type FocusTarget = "code" | "name" | "alert" | "done";

// The address as it is now, not as the server rendered it: Back after the
// setup page link re-renders with the old server props, but the address
// keeps what keepCodeInAddress put there. `typed=1` marks a code the player
// typed, so it is not read out as one the game sent.
function liveAddress() {
  if (typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  return { code: query.get("code"), typed: query.get("typed") === "1", game: query.get("game") };
}

// The form alone, with `claim` passed in so tests need no Convex or Clerk.
// Follows the Freight Fate activation page (app/(en)/activate), which went
// through the site's accessibility review: an always-mounted alert, focus
// moved on every outcome, one plain text field for the code.
//
// The name field is decided at first paint when the address says which game
// sent the player (`upfrontName`), and otherwise appears only when the
// server asks for a name. Once shown it stays, so a live update can never
// take it away while it has focus.
export default function ConnectClient({
  claim,
  initialCode,
  upfrontName = null,
  prefillName = "",
  askComputer = false,
  titles = {},
}: {
  claim: ClaimFn;
  initialCode: string;
  upfrontName?: NameKind | null;
  // A player name to start from. Never used for a driver: that name is
  // public, and a prefilled value is easy to submit without noticing.
  prefillName?: string;
  // "Name this computer", for a code the address says is Freight Fate's.
  askComputer?: boolean;
  titles?: Record<string, string>;
}) {
  const t = usePageT("connect", english);
  const online = usePageT("online", onlineEnglish);
  const codeId = useId();
  const hintId = useId();
  const errorId = useId();
  const nameId = useId();
  const nameReasonId = `${nameId}-reason`;
  const nameHintId = `${nameId}-hint`;
  const nameErrorId = `${nameId}-error`;
  const computerId = useId();
  const doneTitleId = useId();
  const doneBodyId = useId();

  // Where the code came from, settled at first paint.
  const [start] = useState(() => {
    const live = liveAddress();
    if (live?.code) return { code: live.code, fromGame: !live.typed };
    return { code: initialCode, fromGame: Boolean(initialCode) };
  });
  const receivedCode = start.fromGame ? start.code : "";
  const [code, setCode] = useState(start.code);
  const [nameKind, setNameKind] = useState<NameKind | null>(upfrontName);
  // Set when the server asked: the field then says why it appeared.
  const [nameAsked, setNameAsked] = useState(false);
  const [name, setName] = useState(upfrontName === "player" ? prefillName : "");
  const [nameError, setNameError] = useState<NameErrorKind | null>(null);
  const [label, setLabel] = useState("");
  // Sentence and link in one value, so they land in one commit: the alert
  // is atomic, and a link arriving a render later would repeat it.
  const [error, setError] = useState<{ text: string; linkText?: string } | null>(null);
  const [invalidCode, setInvalidCode] = useState(false);
  // Once a code is turned down, the format hint stays, even while the
  // correction is typed.
  const [codeRejected, setCodeRejected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  // Focus moves after the render that mounts its target, never in the same
  // tick: a field the server just asked for does not exist yet.
  const [focusRequest, setFocusRequest] = useState<{ target: FocusTarget; n: number } | null>(null);

  const codeRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const focus = (target: FocusTarget) => setFocusRequest((last) => ({ target, n: (last?.n ?? 0) + 1 }));

  useEffect(() => {
    if (!focusRequest) return;
    const refs = { code: codeRef, name: nameRef, alert: errorRef, done: doneRef };
    refs[focusRequest.target].current?.focus();
  }, [focusRequest]);

  const nameMessage = (kind: NameErrorKind) =>
    nameKind === "driver" ? online(`name.${kind}` as const) : t(`name.${kind}` as const);

  // As on the activation page: focus moves to the name field so its error is
  // read with it, unless the field already has focus, when the alert says it.
  function showNameError(kind: NameErrorKind) {
    setNameError(kind);
    if (document.activeElement === nameRef.current) {
      setError({ text: nameMessage(kind) });
    } else {
      focus("name");
    }
  }

  function showError(text: string, linkText?: string) {
    setError({ text, linkText });
    focus("alert");
  }

  function showCodeError(text: string) {
    setError({ text });
    setInvalidCode(true);
    setCodeRejected(true);
    focus("code");
  }

  // The setup page link leaves this page. Back should find the code again,
  // and the hint with it, even for a code typed by hand.
  // Next's router ignores a replaceState whose state is its own, so null.
  function keepCodeInAddress(game: string) {
    const typedCode = code.trim();
    if (!typedCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set("code", typedCode);
    url.searchParams.set("game", game);
    if (typedCode === receivedCode) {
      url.searchParams.delete("typed");
    } else {
      url.searchParams.set("typed", "1");
    }
    window.history.replaceState(null, "", url);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) {
      return;
    }
    // Cleared in its own render, so the same message given twice is still
    // a change the alert announces.
    flushSync(() => setError(null));
    setInvalidCode(false);
    setNameError(null);

    // A blank code would come back as "not recognized", which sends the
    // player back to the game for nothing.
    if (!code.trim()) {
      showCodeError(t("error.blankCode"));
      return;
    }

    let trimmedName = "";
    if (nameKind) {
      trimmedName = name.trim();
      const rejection: { kind: NameErrorKind } | null =
        nameKind === "driver" ? validateDriverName(trimmedName) : validatePlayerName(trimmedName);
      if (rejection) {
        showNameError(rejection.kind);
        return;
      }
    }

    setBusy(true);
    try {
      const result = await claim({
        userCode: code,
        ...(nameKind ? { displayName: trimmedName } : {}),
        // Blank means the default name. The server's is English, so a
        // translated page sends the one its hint promises.
        ...(askComputer
          ? { label: label.trim() || (online.locale === "en" ? undefined : online("activate.defaultComputer")) }
          : {}),
      });
      if (result.ok) {
        setConnected(titles[result.game] ?? "");
        focus("done");
        return;
      }
      switch (result.code) {
        case "name_needed": {
          // No alert: the reason is read with the field, which takes focus.
          const kind: NameKind = result.game === FREIGHT_FATE ? "driver" : "player";
          setNameKind(kind);
          setNameAsked(true);
          if (kind === "player" && !name) setName(prefillName);
          focus("name");
          return;
        }
        case "name_taken":
          showNameError(PLAYER_NAME_ERRORS.taken.kind);
          return;
        case "name_rejected":
          showNameError(result.reason === "needs_letters" ? LETTERS_ERROR.kind : BLOCKED_ERROR.kind);
          return;
        case "unknown_code":
          showCodeError(t("error.unknownCode"));
          return;
        case "too_many_computers":
          keepCodeInAddress(FREIGHT_FATE);
          showError(t("error.tooManyComputers"), online("activate.error.tooManyComputersLink"));
          return;
        case "not_signed_in":
          showError(t("error.notSignedIn"));
          return;
        case "rate_limited":
          showError(t("error.rateLimited"));
          return;
        default:
          showError(t("error.generic"));
      }
    } catch {
      showError(t("error.generic"));
    } finally {
      setBusy(false);
    }
  }

  // The format hint helps someone typing the code: shown when the game did
  // not hand it over, and again once a code has been turned down.
  const showHint = !receivedCode || codeRejected;
  // The alert describes the code only when the problem is the code.
  const describedBy = [invalidCode ? errorId : null, showHint ? hintId : null].filter(Boolean).join(" ") || undefined;
  const nameDescribedBy = [nameAsked ? nameReasonId : null, nameError ? nameErrorId : null, nameHintId]
    .filter(Boolean)
    .join(" ");
  const busyLabel = nameKind === "driver" ? online("activate.busyCreate") : t("busy");
  const idleLabel =
    nameKind === "driver" ? online("activate.submitCreate") : nameKind === "player" ? t("submitCreate") : t("submit");
  const formTitle =
    nameKind === "driver"
      ? t("formTitleDriverName")
      : nameKind === "player"
        ? t("formTitleName")
        : receivedCode
          ? t("formTitleCheck")
          : t("formTitleEnter");

  return (
    <>
      {/* Always mounted, so a change to its text is announced. */}
      <p
        className={error ? "text-sm font-semibold text-red-700" : "sr-only"}
        id={errorId}
        ref={errorRef}
        role="alert"
        tabIndex={-1}
      >
        {error?.text}
        {/* A conditional child, never a conditional container: the alert
            must stay mounted, and an always-mounted link would be a stray
            tab stop. */}
        {error?.linkText ? (
          <>
            {" "}
            <Link className={`underline ${focusRing}`} href={localeHref(t.locale, SETUP_HREF).href}>
              {error.linkText}
            </Link>
          </>
        ) : null}
      </p>

      <div aria-atomic="true" className="sr-only" role={connected !== null ? undefined : "status"}>
        {busy ? busyLabel : ""}
      </div>

      {connected !== null ? (
        // Not a live region: it mounts already filled while focus lands on
        // it, and the label and description carry both lines.
        <div
          aria-describedby={doneBodyId}
          aria-labelledby={doneTitleId}
          className={`max-w-xl space-y-3 rounded border border-line bg-white p-5 ${focusRing}`}
          ref={doneRef}
          role="group"
          tabIndex={-1}
        >
          <h2 className="text-2xl font-bold text-ink" id={doneTitleId}>
            {connected ? t("doneTitleGame", { game: connected }) : t("doneTitle")}
          </h2>
          <p className="text-slate-800" id={doneBodyId}>
            {connected ? t("doneBodyGame", { game: connected }) : t("doneBody")}
          </p>
        </div>
      ) : (
        <form className="max-w-xl space-y-5 rounded border border-line bg-white p-5" noValidate onSubmit={onSubmit}>
          <h2 className="text-2xl font-bold text-ink">{formTitle}</h2>

          {receivedCode ? (
            <p className="text-slate-800">{t("receivedCode", { code: receivedCode })}</p>
          ) : null}

          <div className="space-y-2">
            <label className="block font-semibold text-ink" htmlFor={codeId}>
              {t("codeLabel")}
            </label>
            <input
              aria-describedby={describedBy}
              aria-invalid={invalidCode || undefined}
              aria-required="true"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="w-full rounded border border-line-strong px-3 py-2 font-mono text-ink"
              id={codeId}
              name="code"
              onChange={(event) => {
                setCode(event.target.value);
                if (invalidCode) {
                  setInvalidCode(false);
                }
              }}
              ref={codeRef}
              required
              spellCheck={false}
              type="text"
              value={code}
            />
            {showHint ? (
              <p className="text-sm text-slate-600" id={hintId}>
                {t("codeHint")}
              </p>
            ) : null}
          </div>

          {nameKind ? (
            <div className="space-y-2">
              <label className="block font-semibold text-ink" htmlFor={nameId}>
                {nameKind === "driver" ? online("name.label") : t("nameLabel")}
              </label>
              {nameAsked ? (
                <p className="text-slate-800" id={nameReasonId}>
                  {nameKind === "driver" ? t("error.nameNeededDriver") : t("error.nameNeededPlayer")}
                </p>
              ) : null}
              <input
                aria-describedby={nameDescribedBy}
                aria-invalid={nameError ? true : undefined}
                aria-required="true"
                className="w-full rounded border border-line-strong px-3 py-2 text-ink"
                id={nameId}
                maxLength={48}
                name="displayName"
                onChange={(event) => {
                  setName(event.target.value);
                  if (nameError) {
                    setNameError(null);
                    setError(null);
                  }
                }}
                ref={nameRef}
                required
                type="text"
                value={name}
              />
              {nameError ? (
                <p className="text-sm text-red-700" id={nameErrorId}>
                  <span aria-hidden="true">⚠ </span>
                  {nameMessage(nameError)}
                </p>
              ) : null}
              <p className="text-sm text-slate-600" id={nameHintId}>
                {nameKind === "driver"
                  ? online.rich("name.hint", {
                      rules: (chunks) => (
                        <Link
                          className={focusRing}
                          href={localeHref(t.locale, NAME_RULES_HREF).href}
                          onClick={() => keepCodeInAddress(FREIGHT_FATE)}
                        >
                          {chunks}
                        </Link>
                      ),
                    })
                  : t("nameHint")}
              </p>
            </div>
          ) : null}

          {askComputer ? (
            <div className="space-y-2">
              <label className="block font-semibold text-ink" htmlFor={computerId}>
                {t("computerLabelOptional")}
              </label>
              <p className="text-sm text-slate-600" id={`${computerId}-hint`}>
                {online("activate.computerHint", { defaultName: online("activate.defaultComputer") })}
              </p>
              <input
                aria-describedby={`${computerId}-hint`}
                autoComplete="off"
                className="w-full rounded border border-line-strong px-3 py-2 text-ink"
                id={computerId}
                maxLength={64}
                name="label"
                onChange={(event) => setLabel(event.target.value)}
                type="text"
                value={label}
              />
            </div>
          ) : null}

          <button
            aria-disabled={busy || undefined}
            className={`rounded bg-action px-4 py-2 font-semibold text-white hover:bg-action-dark aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${focusRing}`}
            type="submit"
          >
            {busy ? busyLabel : idleLabel}
          </button>
        </form>
      )}
    </>
  );
}

// The real wiring: a Clerk session, the account's player and driver, and the
// one claim that takes any code. `game` is the hint the address carries,
// already checked against the games this site knows.
export function ConnectGate({
  initialCode,
  game,
  titles,
}: {
  initialCode: string;
  game: string | null;
  titles: Record<string, string>;
}) {
  const t = usePageT("connect", english);
  const { isLoaded, isSignedIn, user } = useUser();
  // Wait for Convex to hold the Clerk token before asking, so a signed-in
  // account never briefly looks like one with no player or driver.
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.games.getMyGamesPlayer, isAuthenticated ? {} : "skip");
  const driver = useQuery(api.freightFate.getMyDriver, isAuthenticated ? {} : "skip");
  const resolved = isAuthenticated && me !== undefined && driver !== undefined;
  const claimCode = useMutation(api.connect.claimCode);
  const claim = useCallback<ClaimFn>((input) => claimCode(input), [claimCode]);

  const regionRef = useRef<HTMLDivElement>(null);
  const previousSignedIn = useRef(isSignedIn);
  const accountStatus = !isLoaded
    ? t("loading")
    : !isSignedIn
      ? t("signInRequired")
      : !resolved
        ? t("checking")
        : "";

  useEffect(() => {
    const justSignedIn = isSignedIn === true && previousSignedIn.current === false;
    previousSignedIn.current = isSignedIn;
    if (justSignedIn) {
      regionRef.current?.focus();
    }
  }, [isSignedIn]);

  // A status region only until the form takes over, which has its own: two
  // at once can drop or reorder what is announced.
  const statusDiv = (
    <div aria-atomic="true" className="sr-only" role={isSignedIn && resolved ? undefined : "status"}>
      {accountStatus}
    </div>
  );

  if (!isLoaded) {
    return (
      <>
        {statusDiv}
        <p>{t("loading")}</p>
      </>
    );
  }
  if (!isSignedIn) {
    return (
      <>
        {statusDiv}
        <Section title={t("signInTitle")}>
          <AccountControls />
        </Section>
      </>
    );
  }

  // The name is asked up front only when the address says which game sent
  // the player, and the account has nothing to name the new player or driver
  // from. A Freight Fate driver is named after the account's player when
  // there is one, so only an account with neither is asked.
  // The live address, for the same reason as in ConnectClient.
  const live = resolved ? liveAddress() : null;
  const hint = live?.game && Object.hasOwn(titles, live.game) ? live.game : game;
  const upfrontName: NameKind | null = !resolved
    ? null
    : hint === FREIGHT_FATE
      ? me === null && driver === null
        ? "driver"
        : null
      : hint !== null && me === null
        ? "player"
        : null;

  return (
    <div aria-label={t("regionLabel")} ref={regionRef} role="region" tabIndex={-1}>
      {statusDiv}
      {!resolved ? (
        <p className="text-slate-800">{t("checking")}</p>
      ) : (
        <ConnectClient
          askComputer={hint === FREIGHT_FATE}
          claim={claim}
          initialCode={initialCode}
          prefillName={user?.username ?? user?.firstName ?? ""}
          titles={titles}
          upfrontName={upfrontName}
        />
      )}
    </div>
  );
}
