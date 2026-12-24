"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccountControls } from "@/components/AccountControls";
import { Section } from "@/components/Section";
import type { Computer } from "@/lib/studio-bridge/route";

/** The page's calls to the site (lib/studio-bridge/route.ts), passed in so tests need no Clerk. */
export type BridgeApi = {
  /** The computer a link is for, or null when the link is used or too old. */
  linkName(link: string): Promise<string | null>;
  /** Connects it: false when the link ran out meanwhile. */
  approve(link: string): Promise<boolean>;
  computers(): Promise<Computer[]>;
  remove(id: number): Promise<void>;
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-action-dark";
const button = `rounded bg-action px-4 py-2 font-semibold text-white hover:bg-action-dark aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${focusRing}`;
const quietButton = `rounded border border-line-strong px-3 py-1 font-semibold text-ink hover:bg-slate-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${focusRing}`;
const card = "max-w-xl space-y-4 rounded border border-line bg-white p-5";

const TROUBLE = "That didn't work. Try again in a moment.";
const EXPIRED = "This link has been used or is too old. Choose Studio Bridge in Hearken Studio again to get a new one.";

class Expired extends Error {}

/** "DESK", or with its state when another computer has the same name. */
function label(computer: Computer, all: Computer[]): string {
  const shared = all.filter((c) => c.name === computer.name).length > 1;
  return shared ? `${computer.name}, ${state(computer)}` : computer.name;
}
const state = (computer: Computer) => (computer.connected ? "connected" : "not connected");

// Follows the testers page: one always-mounted status line, and focus that
// lands somewhere sensible after every change.
export function StudioBridge({ api, link, address }: { api: BridgeApi; link: string; address: string }) {
  const [computers, setComputers] = useState<Computer[] | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [status, setStatusText] = useState("");
  // Bumped with every message, so the same words twice are read twice.
  const [said, setSaid] = useState(0);
  const [busy, setBusy] = useState(false);
  const askHeading = useRef<HTMLHeadingElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const setStatus = useCallback((text: string) => {
    setStatusText(text);
    setSaid((count) => count + 1);
  }, []);

  useEffect(() => {
    let current = true;
    const failed = () => current && setStatus("This page didn't load properly. Reload it to try again.");
    api.computers().then((list) => current && setComputers(list), failed);
    if (link) {
      api.linkName(link).then((name) => {
        if (!current) return;
        setAsking(name);
        if (name === null) setStatus(EXPIRED);
      }, failed);
    }
    return () => {
      current = false;
    };
  }, [api, link, setStatus]);

  // The question arrives after the page has been read out from the top, so
  // focus goes to it, unless the user is already doing something.
  useEffect(() => {
    const at = document.activeElement;
    if (asking !== null && (!at || at === document.body || at.tagName === "H1")) askHeading.current?.focus();
  }, [asking]);

  /** The list once a computer that was not in it connects, or as it is after 15 seconds. */
  async function arrival(): Promise<{ list: Computer[]; arrived: boolean }> {
    const before = new Set((await api.computers()).map((c) => c.id));
    await api.approve(link).then((ok) => {
      if (!ok) throw new Expired();
    });
    for (let tries = 0; ; tries += 1) {
      const list = await api.computers();
      const arrived = list.some((c) => c.connected && !before.has(c.id));
      if (arrived || tries >= 10) return { list, arrived };
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  /** Focus first, then the words, so the move does not cut them off. */
  function finish(text: string) {
    listHeading.current?.focus();
    setTimeout(() => setStatus(text), 100);
  }

  /** Takes the question away. Reloading must not offer a used link. */
  function close(text: string) {
    window.history.replaceState(null, "", window.location.pathname);
    setAsking(null);
    finish(text);
  }

  async function approve() {
    if (busy || asking === null) return;
    setBusy(true);
    setStatus("Connecting…");
    try {
      const { list, arrived } = await arrival();
      setComputers(list);
      close(arrived ? `${asking} is connected.` : `${asking} hasn't connected yet. Check Hearken on it.`);
    } catch (error) {
      if (error instanceof Expired) close(EXPIRED);
      else setStatus(TROUBLE);
    } finally {
      setBusy(false);
    }
  }

  async function remove(computer: Computer) {
    if (busy) return;
    setBusy(true);
    setStatus("Removing…");
    try {
      await api.remove(computer.id);
      setComputers((list) => list?.filter((c) => c.id !== computer.id) ?? null);
      finish(`${computer.name} removed.`);
    } catch {
      setStatus(TROUBLE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Always mounted, so a change to its text is announced. */}
      <p aria-atomic="true" className="font-semibold text-ink" role="status">
        {status ? <span key={said}>{status}</span> : null}
      </p>

      {asking !== null ? (
        <section className={card}>
          <h2 className={`text-2xl font-bold text-ink ${focusRing}`} ref={askHeading} tabIndex={-1}>
            Connect {asking}?
          </h2>
          <p className="text-slate-800">
            AI apps you sign in to with this account will be able to change the games on {asking} and run programs
            there. Only connect it if you just chose Studio Bridge on that computer.
          </p>
          <button aria-disabled={busy || undefined} className={button} onClick={() => void approve()} type="button">
            Connect {asking}
          </button>
        </section>
      ) : null}

      <section className={card}>
        <h2 className={`text-2xl font-bold text-ink ${focusRing}`} ref={listHeading} tabIndex={-1}>
          Your computers
        </h2>
        {computers === null ? null : computers.length === 0 ? (
          <p className="text-slate-800">None yet. In Hearken Studio, choose Studio Bridge in the Game menu.</p>
        ) : (
          <ul className="space-y-2">
            {computers.map((computer) => (
              <li className="flex items-center justify-between gap-4" key={computer.id}>
                <span className="text-ink">
                  {computer.name}, {state(computer)}
                </span>
                <button
                  aria-disabled={busy || undefined}
                  className={quietButton}
                  onClick={() => void remove(computer)}
                  type="button"
                >
                  Remove {label(computer, computers)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Section title="Add it to an AI app">
        <p>In the app&apos;s connector settings, add a custom connector with this address, then sign in when it asks.</p>
        <p>
          <code>{address}</code>
        </p>
      </Section>
    </div>
  );
}

/** The real wiring: calls made as the signed-in user. */
export function StudioBridgeGate({ link }: { link: string }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const token = useRef(getToken);
  useEffect(() => {
    token.current = getToken;
  }, [getToken]);

  const api = useMemo<BridgeApi>(() => {
    const call = async (method: string, path: string, body?: unknown) => {
      const response = await fetch(`/api/studio-bridge/${path}`, {
        method,
        headers: { Authorization: `Bearer ${await token.current()}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok && response.status !== 410) throw new Error(`answered ${response.status}`);
      return response;
    };
    return {
      linkName: async (value) => (await (await call("GET", `link?link=${encodeURIComponent(value)}`)).json()).name,
      approve: async (value) => (await call("POST", "link", { link: value })).ok,
      computers: async () => (await (await call("GET", "computers")).json()).computers,
      remove: async (id) => void (await call("DELETE", `computers?id=${id}`)),
    };
  }, []);

  if (!isLoaded) return <p role="status">Loading your account…</p>;
  if (!isSignedIn) {
    return (
      <Section title="Sign in to continue">
        <AccountControls />
      </Section>
    );
  }
  return <StudioBridge address={`${window.location.origin}/mcp`} api={api} link={link} />;
}
