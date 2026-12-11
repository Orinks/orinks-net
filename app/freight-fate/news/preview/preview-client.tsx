"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { anyApi } from "convex/server";
import { useEffect, useState } from "react";
import { FreightFatePaperEdition, type PaperTrialWords } from "@/components/FreightFatePaperEdition";
import {
  buildPaperView,
  type PaperChrome,
  type PaperEditionData,
} from "@/lib/freight-fate-paper-view";

// Nothing is said until the sign-in check and the read have both finished,
// so the owner never hears "No edition to preview" before the edition
// arrives. The edition then replaces the heading in one render, with no live
// region for that swap (accessibility review, 2026-11-22). Writers' pieces
// arrive the same way, through the live query, with no announcement of their
// own. The writers' button has its own status line.

const TRIAL_WORDS: PaperTrialWords = {
  plainHeading: "Plain version",
  whyHeading: (writer) => `Why ${writer}'s piece did not print`,
  stale: "The issue's facts changed after it was written.",
  pulled: "It was pulled.",
  checksSaid: "The checks said:",
  noReason: "No reason was recorded.",
};

const MODE_LINES: Record<string, string> = {
  preview: "Only you can see the writers' pieces.",
  on: "Readers can see the writers' pieces.",
};

/**
 * The writers' button. After a press it stays focusable with aria-disabled,
 * and the status line, in the page from the first render, says writing
 * started (design consult, 2026-12-11). A press that fails or is refused
 * says so and leaves the button enabled.
 */
function WritePiecesButton({ issue, mode }: { issue: number; mode: string }) {
  const requestWrite = useMutation(anyApi.freightFatePaperWriter.requestWrite);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const press = async () => {
    if (started || busy) return;
    // Cleared first, so a second failure is announced again.
    setFailed(false);
    setBusy(true);
    try {
      const result = await requestWrite({ issue }) as { ok: boolean } | null;
      setStarted(result?.ok === true);
      setFailed(result?.ok !== true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <hr className="border-line" />
      <div className="py-8">
        {MODE_LINES[mode] ? <p className="mb-4" id="paper-writers-mode">{MODE_LINES[mode]}</p> : null}
        <button
          aria-describedby={MODE_LINES[mode] ? "paper-writers-mode" : undefined}
          aria-disabled={started || busy ? "true" : undefined}
          className="rounded-md bg-action px-4 py-3 font-semibold text-white hover:bg-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-500"
          onClick={() => void press()}
          type="button"
        >
          Write this issue&apos;s pieces
        </button>
        <p className="mt-4" role="status">
          {started ? "Writing started. It takes a minute or two." : failed ? "The writers could not be started." : ""}
        </p>
      </div>
    </>
  );
}

export function PaperPreviewClient({ chrome, siteName, issue }: { chrome: PaperChrome; siteName: string; issue?: number }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const edition = useQuery(
    anyApi.freightFatePaper.getEdition,
    isLoading || !isAuthenticated ? "skip" : (issue === undefined ? {} : { issue }),
  ) as PaperEditionData | null | undefined;
  const title = edition ? `${chrome.masthead} preview, issue ${edition.issue}` : "Edition preview";

  useEffect(() => {
    document.title = `${title} - ${siteName}`;
  }, [title, siteName]);

  if (edition) {
    return (
      <FreightFatePaperEdition
        title={title}
        trialWords={TRIAL_WORDS}
        view={buildPaperView(edition, chrome, { latest: issue === undefined })}
      >
        {edition.writerMode ? <WritePiecesButton issue={edition.issue} mode={edition.writerMode} /> : null}
      </FreightFatePaperEdition>
    );
  }
  const finished = !isLoading && (!isAuthenticated || edition === null);
  return (
    <>
      <header className="border-b border-line pb-8">
        <h1 className="max-w-4xl text-4xl font-bold text-ink sm:text-5xl" tabIndex={-1}>{title}</h1>
      </header>
      {finished ? <p className="py-8 text-lg">No edition to preview.</p> : null}
    </>
  );
}
