"use client";

import { Show, SignOutButton, useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useClientT } from "@/components/i18n/ClientMessages";
import { forgotPasswordHref, signInHref, signUpHref } from "@/lib/account-hrefs";
import { useReturnPath } from "@/lib/use-return-path";
import { userDisplayName } from "@/lib/user-name";

// Matches the Projects/Games/Game Mods disclosures in Header.tsx.
const summaryClass =
  "inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-md px-3 py-2 font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600 [&::-webkit-details-marker]:hidden";
const itemClass =
  "inline-flex min-h-10 w-full items-center rounded-md px-3 py-2 text-left font-semibold text-slate-800 hover:bg-sky-50 hover:text-action focus:outline-none focus:ring-4 focus:ring-sky-600";

/**
 * "Account" disclosure for the primary nav — the header's account entry
 * point. Signed out it offers sign in, create account, and forgot password
 * (links to the Clerk pages); signed in the summary carries the username and
 * the panel offers manage account / sign out. Native details/summary on
 * purpose: it matches the other nav disclosures and announces honest
 * expanded/collapsed state (accessibility-lead reviewed; no ARIA menu roles).
 */
export function AccountNav() {
  const t = useClientT();
  // The account pages are English until they are translated; on a
  // translated page their links say so, like every link to an English page.
  const english = (label: string) => (t.locale === "en" ? label : t("inEnglish", { label }));
  const { user, isLoaded, isSignedIn } = useUser();
  const clerk = useClerk();
  const returnPath = useReturnPath();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  // Signing out unmounts the "Sign out" button that held focus, which would
  // drop focus to <body> and make a screen reader restart at the top of the
  // page. Close the disclosure and move focus to the persistent summary —
  // whose label just changed, giving implicit confirmation of the new state.
  // The activeElement guard keeps cross-tab auth syncs from yanking focus
  // while the user is reading elsewhere. Signing in only closes the
  // disclosure: it happens on the sign-in page, and the redirect back puts
  // focus on the destination heading (RouteFocusManager), which a focus move
  // here would cancel. The undefined init step keeps the initial
  // cookie-restored sign-in from being treated as a transition.
  const wasSignedIn = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    if (wasSignedIn.current === undefined) {
      wasSignedIn.current = isSignedIn;
      return;
    }
    if (isSignedIn !== wasSignedIn.current) {
      const active = document.activeElement;
      const focusWasLost =
        active === document.body || (detailsRef.current?.contains(active) ?? false);
      if (detailsRef.current) {
        detailsRef.current.open = false;
      }
      if (focusWasLost && !isSignedIn) {
        summaryRef.current?.focus();
      }
    }
    wasSignedIn.current = isSignedIn;
  }, [isLoaded, isSignedIn]);

  const label = isSignedIn ? userDisplayName(user, t("account.myAccount")) : t("account.label");

  return (
    <details className="group rounded-md" ref={detailsRef}>
      {/* One clean utterance: aria-label subsumes the visible username into
          "Account: orinks" (2.5.3-safe — visible text is a substring). The
          old sr-only prefix was position:absolute, which broke the text run
          and made NVDA read the label as two lines. */}
      <summary
        aria-label={isSignedIn ? t("account.signedInLabel", { name: label }) : undefined}
        className={summaryClass}
        ref={summaryRef}
      >
        <span>{label}</span>
        <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">
          ▼
        </span>
      </summary>
      <div className="mt-2 flex min-w-52 flex-col rounded-md border border-line bg-white p-2 shadow-sm">
        {!isLoaded ? (
          <p className="px-3 py-2 text-sm text-slate-600">{t("account.loading")}</p>
        ) : (
          <>
            <Show when="signed-out">
              <Link className={itemClass} href={signInHref(returnPath)}>
                {english(t("account.signIn"))}
              </Link>
              <Link className={itemClass} href={signUpHref(returnPath)}>
                {english(t("account.createAccount"))}
              </Link>
              <Link className={itemClass} href={forgotPasswordHref(returnPath)}>
                {english(t("account.forgotPassword"))}
              </Link>
            </Show>
            <Show when="signed-in">
              <button aria-haspopup="dialog" className={itemClass} onClick={() => clerk.openUserProfile()} type="button">
                {t("account.manage")}
              </button>
              <SignOutButton>
                <button className={itemClass} type="button">
                  {t("account.signOut")}
                </button>
              </SignOutButton>
            </Show>
          </>
        )}
      </div>
    </details>
  );
}
