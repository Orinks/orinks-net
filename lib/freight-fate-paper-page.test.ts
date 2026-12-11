import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: <Args extends unknown[], Result>(callback: (...args: Args) => Promise<Result>) =>
    (...args: Args) => callback(...args),
}));
vi.mock("@/lib/convex", () => ({ getConvexClient: () => null }));

import { paperReleaseFrom, renderPaperStory, type PaperStory } from "./freight-fate-paper";
import {
  PAPER_CHROME,
  PAPER_NAME,
  fixtureEdition,
  fixtureListings,
  paperFeedXml,
} from "./freight-fate-paper-page";
import {
  buildPaperView,
  LIST_SECTIONS,
  earlierIssues,
  frontPageHeadlines,
  paperIssueLabel,
  paperPeriodDays,
  paperRecordResult,
  sinceMondaySentence,
  storySegments,
} from "./freight-fate-paper-view";

const names = new Map([["dana-rig", "Dana Rig"], ["lee-ann", "Lee Ann"]]);

function story(kind: string, driverIds: string[], facts: PaperStory["facts"], variant = 0): PaperStory {
  return { id: `${kind}.test`, section: "driver_news", kind, driverIds, facts, variant, rank: 10 };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("a story on the page", () => {
  test("a first delivery with its route prints the route", () => {
    const rendered = renderPaperStory(story("first_delivery", ["lee-ann"], {
      origin: "akron_oh_us", destination: "abingdon_va_us", miles: 402,
    }, 2), names)!;
    expect(rendered.body).toContain("Akron, Ohio");
    expect(rendered.body).toContain("402 miles");
    const { headline, body } = storySegments(rendered);
    expect(headline).toContainEqual({ driverId: "lee-ann", displayName: "Lee Ann" });
    // The name is linked once per story: the body names the driver as text.
    expect(body.some((segment) => "driverId" in segment)).toBe(false);
  });

  test("a first delivery without its optional facts still prints, in the plain wording", () => {
    const rendered = renderPaperStory(story("first_delivery", ["lee-ann"], {}, 2), names)!;
    expect(rendered).not.toBeNull();
    expect(rendered.body).not.toMatch(/\{(?!@)/);
    expect(rendered.body).not.toContain("miles");
  });

  test("a story about a driver who is not nameable now is left out", () => {
    expect(renderPaperStory(story("mile_club", ["gone-driver"], { mark: 100_000 }), names)).toBeNull();
  });

  test("a list of new drivers loses the missing one and is recounted", () => {
    const rendered = renderPaperStory({
      ...story("new_hires", ["lee-ann", "gone-driver", "dana-rig"], { count: 3 }), section: "new_hires",
    }, names)!;
    expect(rendered.drivers.map((driver) => driver.driverId)).toEqual(["lee-ann", "dana-rig"]);
    expect(rendered.headline + rendered.body).not.toMatch(/\b3\b/);
  });
});

describe("the edition view", () => {
  const edition = fixtureEdition()!;
  const view = buildPaperView(edition, PAPER_CHROME, { latest: true });

  test("sections follow the wording file, Since Monday first, empty ones left out", () => {
    const keys = view.sections.map((section) => section.key);
    expect(keys[0]).toBe("since_monday");
    const order = Object.keys(edition.sections);
    const rest = keys.slice(1);
    expect([...rest].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(rest);
    expect(keys).not.toContain("firsts");
    for (const section of view.sections) {
      expect(section.stories.length + (section.table ? 1 : 0) + (section.paragraphs?.length ?? 0)
        + (section.article?.paragraphs.length ?? 0)).toBeGreaterThan(0);
    }
  });

  test("Driver of the week prints right after the front page, as its article alone", () => {
    const keys = view.sections.map((section) => section.key);
    expect(keys.indexOf("driver_of_the_week")).toBe(keys.indexOf("front_page") + 1);
    const feature = view.sections.find((section) => section.key === "driver_of_the_week")!;
    expect(feature.stories).toEqual([]);
    expect(feature.article!.paragraphs.length).toBeGreaterThan(0);
  });

  test("an article replaces the stories it covers; the rest of its section stays", () => {
    const front = view.sections.find((section) => section.key === "front_page")!;
    expect(front.article!.paragraphs[0]).toEqual([
      { driverId: "dana-rig", displayName: "Dana Rig" }, { text: " passed 1,000,000 miles this week." },
    ]);
    // The first into a city has no lead sentence: it stays as its own story.
    expect(front.stories.map((story) => story.id)).toEqual(["first_into_city.mo_k"]);
    const road = view.sections.find((section) => section.key === "road_report")!;
    expect(road.article).toBeDefined();
    expect(road.stories).toEqual([]);
    const blotter = view.sections.find((section) => section.key === "blotter")!;
    // Pat Q's citations are told by the article; Nan B's single one stays listed.
    expect(blotter.stories.map((story) => story.id)).toEqual(["trouble_citations.nan-b"]);
    // The Driver of the week tells Jo Ray's promotion and credential.
    const news = view.sections.find((section) => section.key === "driver_news")!;
    expect(news.stories.map((story) => story.id)).not.toContain("promotion.jo-ray");
    expect(news.stories.map((story) => story.id)).not.toContain("endorsement.jo-ray");
    const standings = view.sections.find((section) => section.key === "carrier_standings")!;
    expect(standings.article!.paragraphs).toHaveLength(1);
    expect(standings.table!.rows).toHaveLength(3);
  });

  test("an article links each driver once, across all its paragraphs", () => {
    const feature = view.sections.find((section) => section.key === "driver_of_the_week")!;
    const links = feature.article!.paragraphs.flat().filter((segment) => "driverId" in segment);
    expect(links).toEqual([{ driverId: "jo-ray", displayName: "Jo Ray" }]);
  });

  test("an answer with no articles draws as it did before them", () => {
    const { articles, ...old } = edition;
    expect(articles!.length).toBe(5);
    const before = buildPaperView(old, PAPER_CHROME, { latest: true });
    expect(before.sections.some((section) => section.article)).toBe(false);
    expect(before.sections.map((section) => section.key)).not.toContain("driver_of_the_week");
    const front = before.sections.find((section) => section.key === "front_page")!;
    expect(front.stories.map((story) => story.id)).toEqual(
      ["mile_club.dana-rig", "first_into_city.mo_k", "own_authority.sam-hollis", "week_totals.all"],
    );
    expect(before.sections.find((section) => section.key === "road_report")!.stories).toHaveLength(5);
  });

  test("the lead's release notes link is its own field, never a paragraph", () => {
    const release = {
      key: "lead", section: "front_page", paragraphs: ["Freight Fate 1.9.8 came out this week."], drivers: [], absorbs: [],
      link: { href: "https://github.com/orinks-games/Freight-Fate/releases/tag/v1.9.8", label: "Release notes for Freight Fate 1.9.8" },
    };
    const withRelease = buildPaperView({ ...edition, articles: [release] }, PAPER_CHROME, { latest: true });
    const front = withRelease.sections.find((section) => section.key === "front_page")!;
    expect(front.article!.link).toEqual(release.link);
    expect(front.article!.paragraphs).toEqual([[{ text: "Freight Fate 1.9.8 came out this week." }]]);
  });

  test("sections keep the wording file's order when the backend sends their keys sorted", () => {
    const sorted = Object.fromEntries(Object.entries(edition.sections).sort(([a], [b]) => a.localeCompare(b)));
    const sent = buildPaperView({ ...edition, sections: sorted }, PAPER_CHROME, { latest: true });
    expect(sent.sections.map((section) => section.key)).toEqual(view.sections.map((section) => section.key));
    const keys = sent.sections.map((section) => section.key);
    expect(keys.indexOf("front_page")).toBeLessThan(keys.indexOf("driver_news"));
  });

  test("the long per-driver sections print as lists; the rest keep a heading per story", () => {
    for (const section of view.sections) {
      expect(section.asList === true).toBe(LIST_SECTIONS.has(section.key));
    }
  });

  test("an issue's days read the same wherever they are named", () => {
    expect(paperIssueLabel({ issue: 24, weekKey: "2026-11-09" })).toBe("Issue 24, November 9 to 15, 2026");
    expect(paperIssueLabel({ issue: 22, weekKey: "2026-10-26" })).toBe("Issue 22, October 26 to November 1, 2026");
    expect(paperIssueLabel({ issue: 30, weekKey: "2026-12-28" })).toBe("Issue 30, December 28, 2026 to January 3, 2027");
  });

  test("an archive page has no Since Monday", () => {
    const archive = buildPaperView(fixtureEdition(24)!, PAPER_CHROME, { latest: false });
    expect(archive.sections.map((section) => section.key)).not.toContain("since_monday");
  });

  test("records are a table, and a record held by a driver who left is dropped", () => {
    const records = view.sections.find((section) => section.key === "records")!;
    expect(records.stories).toEqual([]);
    expect(records.table!.caption).toBe(PAPER_CHROME.records.caption);
    expect(records.table!.rows.map((row) => row.header)).not.toContainEqual({ text: "Most new cities" });
    expect(records.table!.rows[0].cells).toEqual([
      { driverId: "dana-rig", displayName: "Dana Rig" }, { text: "4,210 miles" },
    ]);
  });

  test("Since Monday carries the open week's standings: drivers by place, then carriers", () => {
    const since = view.sections.find((section) => section.key === "since_monday")!;
    expect(since.headingDay).toEqual({ iso: "2026-11-23", label: "November 23" });
    const [drivers, carriers] = since.tables!;
    expect(drivers.caption).toBe("Drivers by miles since Monday");
    expect(drivers.columns).toEqual(["Place", "Driver", "Miles", "Loads"]);
    expect(drivers.rows).toHaveLength(10);
    expect(drivers.rows[0]).toEqual({
      lead: "1", header: { driverId: "mo-k", displayName: "Mo K" }, cells: [{ text: "9,120" }, { text: "11" }],
    });
    expect(carriers.caption).toBe("Carriers by miles since Monday");
    expect(carriers.rows[0].header).toEqual({ text: "Northstar Freight Lines" });
    expect(carriers.rows[0].cells).toEqual([{ text: "24,470" }, { text: "28" }, { text: "5" }, { text: "96.4%" }]);
  });

  test("drivers on equal miles share a place", () => {
    const tied = { ...edition, standingsSoFar: { ...edition.standingsSoFar!, drivers: [
      { driverId: "mo-k", displayName: "Mo K", miles: 900, deliveries: 3 },
      { driverId: "dana-rig", displayName: "Dana Rig", miles: 900, deliveries: 2 },
      { driverId: "lee-ann", displayName: "Lee Ann", miles: 400, deliveries: 1 },
    ] } };
    const table = buildPaperView(tied, PAPER_CHROME, { latest: true }).sections[0].tables![0];
    expect(table.rows.map((row) => row.lead)).toEqual(["1", "1", "3"]);
  });

  test("standings left from the edition's own week, or with no rows, are not shown", () => {
    const stale = { ...edition, standingsSoFar: { ...edition.standingsSoFar!, periodStart: edition.periodStart } };
    expect(buildPaperView(stale, PAPER_CHROME, { latest: true }).sections[0].tables).toBeUndefined();
    const empty = { ...edition, standingsSoFar: { ...edition.standingsSoFar!, drivers: [], carriers: [] } };
    expect(buildPaperView(empty, PAPER_CHROME, { latest: true }).sections[0].tables).toBeUndefined();
    const none = { ...edition, sinceMonday: null };
    const alone = buildPaperView(none, PAPER_CHROME, { latest: true }).sections[0];
    // With no loads counted yet, the standings keep the section and its date.
    expect(alone.key).toBe("since_monday");
    expect(alone.paragraphs).toEqual([[]]);
    expect(alone.tables).toHaveLength(2);
  });

  test("standings from before a skipped issue name their Monday in the captions", () => {
    const earlier = Date.parse("2026-11-16T05:00:00Z");
    const skipped = {
      ...edition,
      periodEnd: earlier,
      standingsSoFar: { ...edition.standingsSoFar!, periodStart: earlier },
    };
    const since = buildPaperView(skipped, PAPER_CHROME, { latest: true }).sections[0];
    expect(since.tables!.map((table) => table.caption)).toEqual([
      "Drivers by miles since November 16", "Carriers by miles since November 16",
    ]);
  });

  test("carrier standings follow the column order and give the on-time rate, or say it is not recorded", () => {
    const standings = view.sections.find((section) => section.key === "carrier_standings")!.table!;
    expect(standings.columns).toEqual(["Carrier", "Miles", "Loads", "Drivers on the road", "On time"]);
    expect(standings.rows[0].cells).toEqual([{ text: "26,400" }, { text: "58" }, { text: "12" }, { text: "96.5%" }]);
    expect(standings.rows[0].cells.at(-1)).toEqual({ text: "96.5%" });
    expect(standings.rows.at(-1)!.cells.at(-1)).toEqual({ text: "Not recorded" });
  });

  test("game news is the stored story with its release notes as the body", () => {
    const section = view.sections.find((entry) => entry.key === "game_news")!;
    expect(section.stories).toEqual([{
      id: "game_release.all",
      headline: [{ text: "Freight Fate 1.9.7 is out" }],
      body: [],
      link: { href: "https://github.com/orinks-games/Freight-Fate/releases/tag/v1.9.7", label: "Release notes for Freight Fate 1.9.7" },
    }]);
  });

  test("a story whose body is empty prints as its headline alone", () => {
    const blotter = view.sections.find((entry) => entry.key === "blotter")!;
    expect(blotter.stories.every((story) => story.body.length === 0 && !story.link)).toBe(true);
  });

  test("more than four new hires print as a list of links, with no sentence", () => {
    const hires = view.sections.find((entry) => entry.key === "new_hires")!.stories[0];
    expect(hires.body).toEqual([]);
    expect(hires.list!.map((driver) => driver.displayName)).toEqual(["Ike T", "Lee Ann", "Nan B", "Rosa M", "Tomas V"]);
    const few = renderPaperStory({
      id: "new_hires.all", section: "new_hires", kind: "new_hires", driverIds: ["lee-ann", "dana-rig"],
      facts: { count: 2 }, variant: 0, rank: 10,
    }, names)!;
    const built = buildPaperView({ ...edition, stories: [few] }, PAPER_CHROME, { latest: false });
    const story = built.sections.find((entry) => entry.key === "new_hires")!.stories[0];
    expect(story.list).toBeUndefined();
    expect(story.body.filter((segment) => "driverId" in segment)).toHaveLength(2);
  });

  test("the period runs from its first day to the day before it closed, Eastern", () => {
    expect(paperPeriodDays(edition.periodStart, edition.periodEnd)).toEqual({
      firstDay: { iso: "2026-11-16", label: "November 16" },
      lastDay: { iso: "2026-11-22", label: "22, 2026" },
    });
  });

  test("the back page heads each piece with its kind", () => {
    expect(view.backPage!.heading).toBe(PAPER_CHROME.backPageHeading);
    expect(view.backPage!.pieces[0].title).toBe("From the fuel desk: The coffee is the same");
  });
});

describe("wording the page owns", () => {
  test("record results carry their unit, singular for one", () => {
    expect(paperRecordResult("heaviest_load", 44_000)).toBe("44,000 pounds");
    expect(paperRecordResult("most_new_cities", 1)).toBe("1 city");
  });

  test("Since Monday reads as one sentence, and is absent before a load is in", () => {
    expect(sinceMondaySentence({ weekKey: "w", asOf: 0, drivers: 1, loads: 1, miles: 402, tons: 20 }))
      .toBe("1 driver has delivered 1 load and 20 tons of freight over 402 miles.");
    expect(sinceMondaySentence({ weekKey: "w", asOf: 0, drivers: 0, loads: 0, miles: 0, tons: 0 })).toBeNull();
  });

  test("a release answer gives its version and nothing else, and only for a plain tag", () => {
    expect(paperReleaseFrom({ tag_name: "v1.9.7", published_at: "2026-11-21T22:29:00Z", html_url: "x" }))
      .toEqual({ version: "1.9.7", publishedAt: Date.parse("2026-11-21T22:29:00Z") });
    expect(paperReleaseFrom({ tag_name: "v1.9.8-beta", published_at: "2026-11-21T22:29:00Z" })).toBeNull();
    expect(paperReleaseFrom({ tag_name: "v1.9.7", published_at: "2026-11-21T22:29:00Z", prerelease: true })).toBeNull();
    expect(paperReleaseFrom("nope")).toBeNull();
  });
});

describe("earlier issues", () => {
  test("twenty a page, with a link to older ones only when there are more", () => {
    const first = earlierIssues(fixtureListings(), 25);
    expect(first.issues).toHaveLength(20);
    expect(first.issues[0]).toMatchObject({ issue: 24, href: "/freight-fate/news/24" });
    expect(first.olderHref).toBe("/freight-fate/news/archive?before=5");
    const last = earlierIssues(fixtureListings(), 5);
    expect(last.issues.map((row) => row.issue)).toEqual([4, 3, 2, 1]);
    expect(last.olderHref).toBeNull();
  });
});

describe("the feed", () => {
  test("one item per edition, the front-page headlines as its description", () => {
    const edition = fixtureEdition()!;
    const xml = paperFeedXml("https://orinks.net", [
      { issue: 25, publishedAt: edition.publishedAt, weekKey: edition.weekKey, headlines: frontPageHeadlines(edition) },
      { issue: 24, publishedAt: null, weekKey: "2026-11-09", headlines: [] },
    ]);
    expect(xml).toContain(`<title>${PAPER_NAME}, issue 25</title>`);
    expect(xml).toContain("<link>https://orinks.net/freight-fate/news/25</link>");
    expect(xml).toContain("<description>Dana Rig");
    expect(xml).not.toContain("{@");
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml.match(/<description>/g)).toHaveLength(2); // the channel's, and issue 25's
    expect(xml).toContain(new Date("2026-11-16T12:00:00Z").toUTCString());
  });

  test("names are escaped", () => {
    const xml = paperFeedXml("https://orinks.net", [{ issue: 1, publishedAt: 0, weekKey: "", headlines: ["A & B <c>"] }]);
    expect(xml).toContain("A &amp; B &lt;c&gt;.");
  });
});
