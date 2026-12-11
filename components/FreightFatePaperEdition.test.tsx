import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { FreightFatePaperEdition, type PaperTrialWords } from "./FreightFatePaperEdition";
import type { PaperView } from "@/lib/freight-fate-paper-view";

const WORDS: PaperTrialWords = {
  plainHeading: "Plain version",
  whyHeading: (writer) => `Why ${writer}'s piece did not print`,
  stale: "The issue's facts changed after it was written.",
  pulled: "It was pulled.",
  checksSaid: "The checks said:",
  noReason: "No reason was recorded.",
};

const DISCLOSURE = "The writers and the people they quote are made up. An AI model writes their pieces from the week's records.";

function view(extra: Partial<PaperView> = {}): PaperView {
  return {
    masthead: "The Mile Marker",
    issue: 3,
    firstDay: { iso: "2026-11-16", label: "November 16" },
    lastDay: { iso: "2026-11-22", label: "22, 2026" },
    sections: [
      {
        key: "road_report", heading: "Road report", asList: true,
        article: {
          byline: "Ruth Calloway",
          paragraphs: [[{ text: "Heavy rain met 9 loads." }]],
          trial: { writer: "Ruth Calloway", state: "printed", plain: [[{ text: "The plain paragraph." }]] },
        },
        stories: [{ id: "s1", headline: [{ text: "Nan B drove under a chain law" }], body: [] }],
      },
      {
        key: "blotter", heading: "Blotter",
        article: { paragraphs: [[{ text: "Troopers wrote 14 citations." }]], trial: { writer: "Gus Bracken", state: "failed", reasons: ["Do not use dashes.", "Too long."] } },
        stories: [],
      },
      {
        key: "carrier_standings", heading: "Carrier standings",
        article: { paragraphs: [[{ text: "Northstar led." }]], trial: { writer: "Mickey Duval", state: "stale" } },
        stories: [],
        table: { id: "t", caption: "Carriers", columns: ["Carrier"], rows: [{ header: { text: "Northstar" }, cells: [] }] },
      },
      {
        key: "opinion", heading: "From the Porch",
        article: { paragraphs: [], trial: { writer: "Wendell Akers", state: "pulled" } },
        stories: [],
      },
    ],
    backPage: { heading: "Back page: fiction", pieces: [{ id: "b", title: "Tall tale: A story", body: ["Once."] }] },
    disclosure: DISCLOSURE,
    ...extra,
  };
}

const order = (html: string, ...parts: string[]) => {
  const at = parts.map((part) => html.indexOf(part));
  for (const index of at) expect(index).toBeGreaterThanOrEqual(0);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

describe("the edition with writers' pieces", () => {
  test("the byline is a paragraph right after the section's heading, with no period", () => {
    const html = renderToStaticMarkup(<FreightFatePaperEdition title="The Mile Marker, issue 3" view={view()} />);
    expect(html).toMatch(/Road report<\/h2><div[^>]*><p[^>]*>By Ruth Calloway<\/p><p>Heavy rain met 9 loads\.<\/p>/);
  });

  test("the disclosure is one paragraph after the last section, before what follows the edition", () => {
    const html = renderToStaticMarkup(
      <FreightFatePaperEdition title="t" view={view()}><nav>Earlier issues</nav></FreightFatePaperEdition>,
    );
    expect(html).toContain(`<hr class="border-line"/><p class="py-8 text-lg">${DISCLOSURE.replace("'", "&#x27;")}</p>`);
    order(html, "Back page: fiction", `${DISCLOSURE.replace("'", "&#x27;")}</p>`, "<nav>Earlier issues</nav>");
  });

  test("the public page draws no preview headings", () => {
    const html = renderToStaticMarkup(<FreightFatePaperEdition title="t" view={view()} />);
    expect(html).not.toContain("Plain version");
    expect(html).not.toContain("did not print");
    expect(html).not.toContain("The plain paragraph.");
  });

  test("the preview puts each note at the end of its section, after the stories and table", () => {
    const html = renderToStaticMarkup(<FreightFatePaperEdition title="t" trialWords={WORDS} view={view()} />);
    order(html, "Nan B drove under a chain law", "<h3>Plain version</h3><p>The plain paragraph.</p>", "Blotter</h2>");
    expect(html).toContain("<h3>Why Gus Bracken&#x27;s piece did not print</h3><p>The checks said:</p><ul><li>Do not use dashes.</li><li>Too long.</li></ul>");
    order(html, "<th", "<h3>Why Mickey Duval&#x27;s piece did not print</h3><p>The issue&#x27;s facts changed after it was written.</p>");
    // From the Porch keeps its own heading, before the back page.
    order(html, "From the Porch</h2>", "<h3>Why Wendell Akers&#x27;s piece did not print</h3><p>It was pulled.</p>", "Back page: fiction");
  });

  test("a failure with no reasons says so; a printed piece with no plain paragraphs draws no note", () => {
    const empty = view();
    empty.sections[0].article!.trial = { writer: "Ruth Calloway", state: "printed", plain: [] };
    empty.sections[1].article!.trial = { writer: "Gus Bracken", state: "failed", reasons: [] };
    const html = renderToStaticMarkup(<FreightFatePaperEdition title="t" trialWords={WORDS} view={empty} />);
    expect(html).not.toContain("Plain version");
    expect(html).toContain("<h3>Why Gus Bracken&#x27;s piece did not print</h3><p>No reason was recorded.</p>");
    expect(html).not.toContain("The checks said:");
  });

  test("an edition with no bylines or disclosure draws as before", () => {
    const plain = view({ disclosure: undefined });
    plain.sections = plain.sections.slice(0, 1).map((section) => ({
      ...section, article: { paragraphs: section.article!.paragraphs },
    }));
    const html = renderToStaticMarkup(<FreightFatePaperEdition title="t" view={plain} />);
    expect(html).not.toContain("By ");
    expect(html).not.toContain("made up");
    expect(html).toMatch(/Road report<\/h2><div[^>]*><p>Heavy rain met 9 loads\.<\/p>/);
  });
});
