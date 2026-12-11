"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Section } from "@/components/Section";
import { api } from "@/convex/_generated/api";
import { ENGLISH_HIDE_TEXT as ENGLISH, type HideText } from "./hide-text";

/** On the player's own page, signed in: a switch to hide it. Nothing for
 * anyone else. */
export function HidePage({ name, text = ENGLISH }: { name: string; text?: HideText }) {
  const me = useQuery(api.games.getMyGamesPlayer);
  const setHidden = useMutation(api.games.setProfileHidden);
  const router = useRouter();
  // Held here so the box does not flip back while the save is on its way.
  const [hidden, setLocal] = useState<boolean | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const id = useId();
  if (!me || me.displayName.toLowerCase() !== name.toLowerCase()) return null;
  const shown = hidden ?? me.profileHidden;

  async function toggle(next: boolean) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    setLocal(next);
    try {
      const done = await setHidden({ hidden: next });
      if (done.ok) {
        router.refresh();
      } else {
        setLocal(!next);
        setStatus(text["hide.signIn"]);
      }
    } catch {
      setLocal(!next);
      setStatus(text["hide.failed"]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title={text["hide.title"]}>
      <p>
        <input
          aria-disabled={busy || undefined}
          checked={shown}
          className="mr-2"
          id={id}
          onChange={(event) => toggle(event.target.checked)}
          type="checkbox"
        />
        <label htmlFor={id}>{text["hide.label"]}</label>
      </p>
      <p aria-atomic="true" aria-live="polite" role="status">
        {status}
      </p>
    </Section>
  );
}
