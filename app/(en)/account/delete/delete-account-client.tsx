"use client";

import { useClerk, useReverification, useSession, useUser } from "@clerk/nextjs";
import { isReverificationCancelledError } from "@clerk/nextjs/errors";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { signInHref } from "@/lib/account-hrefs";
import { userDisplayName } from "@/lib/user-name";

type AccountUser = NonNullable<ReturnType<typeof useUser>["user"]>;

function DeleteAccountForm({
  user,
  sessionId,
  onDeleted,
}: {
  user: AccountUser;
  sessionId: string;
  onDeleted: () => void;
}) {
  const clerk = useClerk();
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const deleteAccount = useReverification(async (userId: string, confirmedSessionId: string) => {
    if (clerk.user?.id !== userId || clerk.session?.id !== confirmedSessionId) {
      throw new Error("The selected account changed.");
    }
    await clerk.user.delete();
    return "deleted" as const;
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || inFlight.current) {
      return;
    }
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      if ((await deleteAccount(user.id, sessionId)) !== "deleted") {
        throw new Error("Deletion was not completed.");
      }
      onDeleted();
    } catch (error) {
      setError(
        isReverificationCancelledError(error)
          ? "Verification canceled. Your account was not deleted."
          : "Could not confirm deletion. If you are still signed in, try again.",
      );
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  const name = userDisplayName(user, "");
  const email = user.primaryEmailAddress?.emailAddress;
  const identifier = name && email
    ? `${name} (${email})`
    : name || email || user.primaryPhoneNumber?.phoneNumber || user.id;

  return (
    <>
      <p>Signed in as <strong>{identifier}</strong>.</p>
      <p>
        Deletion is permanent. It removes your orinks.net account, your Freight Fate driver profile,
        cloud backups, and online records, as well as saved games and scores tied to this account on
        orinks.net. Careers saved on your devices stay there.
      </p>
      <form className="space-y-4" onSubmit={submit}>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5"
            checked={confirmed}
            disabled={pending}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          I want to permanently delete this account.
        </label>
        <button
          type="submit"
          aria-disabled={!confirmed || pending}
          className="min-h-11 rounded-md bg-red-800 px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:opacity-60"
        >
          Delete account
        </button>
        <p role="status">{pending ? "Deleting your account…" : ""}</p>
        <p role="alert">{error}</p>
      </form>
    </>
  );
}

export function DeleteAccountClient() {
  const { isLoaded, user } = useUser();
  const { isLoaded: sessionLoaded, session } = useSession();
  const [deleted, setDeleted] = useState(false);

  return (
    <section aria-label="Account deletion" className="max-w-2xl space-y-4">
      {deleted ? (
        <p tabIndex={-1} ref={(element) => { element?.focus(); }}>Your account was deleted.</p>
      ) : !isLoaded || !sessionLoaded ? (
        <p>Loading account…</p>
      ) : !user || !session ? (
        <Link className="font-semibold text-action underline" href={signInHref("/account/delete")}>
          Sign in to delete your account
        </Link>
      ) : (
        <DeleteAccountForm
          key={session.id}
          user={user}
          sessionId={session.id}
          onDeleted={() => setDeleted(true)}
        />
      )}
    </section>
  );
}
