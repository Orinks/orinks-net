import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { PaperScrollRegion } from "./PaperScrollRegion";
import type { PaperTextSegment } from "@/lib/freight-fate-paper-text";
import type { PaperView, PaperViewArticle, PaperViewSection, PaperViewTable } from "@/lib/freight-fate-paper-view";

/** The preview page's words for a writer's piece; the public page passes none. */
export type PaperTrialWords = {
  plainHeading: string;
  whyHeading: (writer: string) => string;
  stale: string;
  pulled: string;
  /** Before a failed piece's reasons. */
  checksSaid: string;
  /** A failed piece with no reasons. */
  noReason: string;
};

// One edition of the driver newspaper, as a document: the masthead is the
// page's h1, each section an h2, each story an h3 and its paragraph. No
// article elements, one column, and no table of contents on the public page;
// the owner's preview adds only its Writers list (design consult,
// 2026-12-11) (accessibility review,
// 2026-11-22). The long per-driver sections (LIST_SECTIONS) print one list
// item per story instead, so moving by heading is not a walk through every
// driver (owner, 2026-12-10). A section's article is plain paragraphs right
// after its h2, with no heading of its own (design consult, 2026-12-10). Pure
// markup, so the owner's preview can draw it in the browser.

export function PaperSegments({ segments }: { segments: PaperTextSegment[] }) {
  return (
    <>
      {segments.map((segment, index) => ("text" in segment
        ? <Fragment key={index}>{segment.text}</Fragment>
        : (
          <Link className="text-action underline" href={`/freight-fate/drivers/${segment.driverId}`} key={index}>
            {segment.displayName}
          </Link>
        )))}
    </>
  );
}

/** Whether a headline already ends a sentence, so a list item adds no period. */
function endsSentence(segments: PaperTextSegment[]) {
  const last = segments.at(-1);
  const text = last ? ("text" in last ? last.text : last.displayName) : "";
  return /[.!?]$/.test(text.trimEnd());
}

// The three-column records table fits a 320px screen; the five-column
// standings table can be wider, so it sits in a region that becomes a Tab
// stop only while it overflows (PaperScrollRegion).
function PaperTable({ table }: { table: PaperViewTable }) {
  const content = (
    <table className="not-prose w-full border-collapse text-left">
      <caption className="mb-2 text-left font-semibold" id={table.id}>{table.caption}</caption>
      <thead>
        <tr className="border-b border-line-strong">
          {table.columns.map((column) => <th className="py-2 pr-2 align-bottom" key={column} scope="col">{column}</th>)}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr className="border-b border-line align-top" key={"text" in row.header ? row.header.text : row.header.driverId}>
            {row.lead !== undefined ? <td className="py-2 pr-2">{row.lead}</td> : null}
            <th className="py-2 pr-2 font-semibold" scope="row"><PaperSegments segments={[row.header]} /></th>
            {row.cells.map((cell, index) => (
              <td className="py-2 pr-2" key={index}><PaperSegments segments={[cell]} /></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return table.columns.length > 3 ? <PaperScrollRegion labelledBy={table.id}>{content}</PaperScrollRegion> : content;
}

/**
 * How a writer's piece fared, at the end of its section, so the heading
 * owns nothing of the section's own stories or tables (design consult,
 * 2026-12-11).
 */
function PaperTrialNote({ trial, words }: { trial: NonNullable<PaperViewArticle["trial"]>; words: PaperTrialWords }) {
  if (trial.state === "printed") {
    if (!trial.plain || trial.plain.length === 0) return null;
    return (
      <>
        <h3>{words.plainHeading}</h3>
        {trial.plain.map((paragraph, index) => <p key={index}><PaperSegments segments={paragraph} /></p>)}
      </>
    );
  }
  const reasons = trial.reasons ?? [];
  return (
    <>
      <h3>{words.whyHeading(trial.writer)}</h3>
      {trial.state === "failed" && reasons.length > 0 ? (
        <>
          <p>{words.checksSaid}</p>
          <ul>{reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
        </>
      ) : null}
      {trial.state === "failed" && reasons.length === 0 ? <p>{words.noReason}</p> : null}
      {trial.state === "stale" ? <p>{words.stale}</p> : null}
      {trial.state === "pulled" ? <p>{words.pulled}</p> : null}
    </>
  );
}

/** The id of a section's h2, which the preview's Writers list links to. */
export function paperSectionId(key: string) {
  return `paper-section-${key}`;
}

function PaperSection({ section, trialWords }: { section: PaperViewSection; trialWords?: PaperTrialWords }) {
  return (
    <section className="py-8">
      <h2 className="mb-4 text-2xl font-bold text-ink" id={paperSectionId(section.key)}>
        {section.heading}
        {section.headingDay ? <>, <time dateTime={section.headingDay.iso}>{section.headingDay.label}</time></> : null}
      </h2>
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold">
        {section.article?.byline ? <p className="text-base font-semibold text-slate-700">By {section.article.byline}</p> : null}
        {section.article?.paragraphs.map((paragraph, index) => (
          <p key={`article-${index}`}><PaperSegments segments={paragraph} /></p>
        ))}
        {section.article?.link ? <p><a href={section.article.link.href}>{section.article.link.label}</a></p> : null}
        {section.paragraphs?.map((paragraph, index) => (
          <p key={index}>
            {section.asOf && index === 0
              ? <>As of <time dateTime={section.asOf.iso}>{section.asOf.label}</time>{paragraph.length > 0 ? ": " : "."}</>
              : null}
            <PaperSegments segments={paragraph} />
          </p>
        ))}
        {section.table
          ? <PaperTable table={section.table} />
          : null}
        {section.tables?.map((table) => <PaperTable key={table.id} table={table} />)}
        {section.asList ? (section.stories.length > 0 ? (
          <ul>
            {section.stories.map((story) => (
              <li key={story.id}>
                <PaperSegments segments={story.headline} />
                {endsSentence(story.headline) ? null : "."}
                {story.body.length > 0 ? <>{" "}<PaperSegments segments={story.body} /></> : null}
              </li>
            ))}
          </ul>
        ) : null) : section.stories.map((story) => (
          <div key={story.id}>
            <h3><PaperSegments segments={story.headline} /></h3>
            {story.body.length > 0 || story.link ? (
              <p>
                <PaperSegments segments={story.body} />
                {story.link ? <>{story.body.length > 0 ? " " : null}<a href={story.link.href}>{story.link.label}</a></> : null}
              </p>
            ) : null}
            {story.list ? (
              <ul>{story.list.map((driver) => <li key={driver.driverId}><PaperSegments segments={[driver]} /></li>)}</ul>
            ) : null}
          </div>
        ))}
        {trialWords && section.article?.trial ? <PaperTrialNote trial={section.article.trial} words={trialWords} /> : null}
      </div>
    </section>
  );
}

export function FreightFatePaperEdition({ view, title, children, trialWords, beforeSections }: {
  view: PaperView;
  title: string;
  children?: ReactNode;
  /** Drawn after the header, before the first section: the preview's Writers block. */
  beforeSections?: ReactNode;
  /** The owner's preview: how each writer's piece fared. */
  trialWords?: PaperTrialWords;
}) {
  return (
    <>
      <header className="border-b border-line pb-8">
        <h1 className="max-w-4xl text-4xl font-bold text-ink sm:text-5xl" tabIndex={-1}>{title}</h1>
        <p className="mt-4 text-lg text-slate-700">
          <time dateTime={view.firstDay.iso}>{view.firstDay.label}</time>
          {" to "}
          <time dateTime={view.lastDay.iso}>{view.lastDay.label}</time>
        </p>
      </header>
      {beforeSections}
      {view.sections.map((section) => <PaperSection key={section.key} section={section} trialWords={trialWords} />)}
      {view.backPage ? (
        <section className="py-8">
          <h2 className="mb-4 text-2xl font-bold text-ink">{view.backPage.heading}</h2>
          <div className="prose prose-slate max-w-none">
            {view.backPage.pieces.map((piece) => (
              <div key={piece.id}>
                <h3>{piece.title}</h3>
                {piece.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {view.disclosure ? (
        <>
          <hr className="border-line" />
          <p className="py-8 text-lg">{view.disclosure}</p>
        </>
      ) : null}
      {children}
    </>
  );
}

/** The earlier-issues list at the end of an edition. */
export function PaperEarlierIssues({ issues, olderHref, latestHref }: {
  issues: Array<{ issue: number; href: string; label: string }>;
  olderHref: string | null;
  latestHref?: string;
}) {
  if (issues.length === 0 && !latestHref) return null;
  return (
    <nav aria-labelledby="paper-earlier-issues" className="py-8">
      <h2 className="mb-4 text-2xl font-bold text-ink" id="paper-earlier-issues">Earlier issues</h2>
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold">
        {issues.length > 0 ? (
          <ul>{issues.map((row) => <li key={row.issue}><Link href={row.href}>{row.label}</Link></li>)}</ul>
        ) : null}
        {olderHref ? <p><Link href={olderHref}>Older issues</Link></p> : null}
        {latestHref ? <p><Link href={latestHref}>Latest issue</Link></p> : null}
      </div>
    </nav>
  );
}
