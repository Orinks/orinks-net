"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { anyApi } from "convex/server";
import { useEffect, useState } from "react";
import { FreightFatePaperEdition, paperSectionId, type PaperTrialWords } from "@/components/FreightFatePaperEdition";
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
// own. The Writers block's status line is the page's only live region.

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

const PIECE_STATE: Record<string, (writer: string) => string> = {
  printed: (writer) => `written by ${writer}.`,
  failed: () => "did not print.",
  stale: () => "did not print.",
  pulled: () => "did not print.",
  none: () => "not written yet.",
};

/**
 * The Writers block, right after the header: the mode line, the button and
 * its status line, then one line per piece (director, 2026-12-11). After a
 * press the button stays focusable with aria-disabled, and the status line,
 * in the page from the first render, is the block's only live region. A
 * press that fails or is refused says so and leaves the button enabled. The
 * list follows the live query with no announcement. Section names are plain
 * links to the section's h2, so the browser moves the reading point there.
 */
function WritersBlock({ edition, onPage }: { edition: PaperEditionData; onPage: ReadonlySet<string> }) {
  const requestWrite = useMutation(anyApi.freightFatePaperWriter.requestWrite);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const mode = edition.writerMode ?? "";
  const press = async () => {
    if (started || busy) return;
    // Cleared first, so a second failure is announced again.
    setFailed(false);
    setBusy(true);
    try {
      const result = await requestWrite({ issue: edition.issue }) as { ok: boolean } | null;
      setStarted(result?.ok === true);
      setFailed(result?.ok !== true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const pieces = edition.writerPieces ?? [];
  return (
    <section className="py-8">
      <h2 className="mb-4 text-2xl font-bold text-ink">Writers</h2>
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold">
        {MODE_LINES[mode] ? <p id="paper-writers-mode">{MODE_LINES[mode]}</p> : null}
        <p>
          <button
            aria-describedby={MODE_LINES[mode] ? "paper-writers-mode" : undefined}
            aria-disabled={started || busy ? "true" : undefined}
            className="not-prose rounded-md bg-action px-4 py-3 font-semibold text-white hover:bg-action-dark focus:outline-none focus:ring-4 focus:ring-sky-600 focus:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-500"
            onClick={() => void press()}
            type="button"
          >
            Write this issue&apos;s pieces
          </button>
        </p>
        <p role="status">
          {started ? "Writing started. It takes a minute or two." : failed ? "The writers could not be started." : ""}
        </p>
        {pieces.length > 0 ? (
          <ul>
            {pieces.map((piece) => {
              const name = edition.sections[piece.section] ?? piece.section;
              const said = (PIECE_STATE[piece.state] ?? PIECE_STATE.none)(piece.writer);
              return (
                <li key={piece.section}>
                  {onPage.has(piece.section) ? <a href={`#${paperSectionId(piece.section)}`}>{name}</a> : name}
                  {`: ${said}`}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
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
    const view = buildPaperView(edition, chrome, { latest: issue === undefined });
    const onPage = new Set(view.sections.map((section) => section.key));
    return (
      <FreightFatePaperEdition
        beforeSections={edition.writerMode
          ? <WritersBlock edition={edition} key={edition.issue} onPage={onPage} />
          : null}
        title={title}
        trialWords={TRIAL_WORDS}
        view={view}
      />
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
