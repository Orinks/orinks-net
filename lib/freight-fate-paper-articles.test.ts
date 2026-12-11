import { describe, expect, test } from "vitest";
import articles from "../data/freight-fate-paper-articles.json";
import {
  CARRIER_ON_TIME_MIN_LOADS,
  PAPER_ARTICLES,
  buildPaperArticles,
  featureScore,
  pickFeatureDriver,
  renderPaperArticle,
  renderPaperEditionWithArticles,
  validatePaperArticles,
  type PaperArticle,
  type PaperArticleKey,
} from "./freight-fate-paper-articles";
import { paperTextPlain, type PaperStory, type StoredPaperEdition } from "./freight-fate-paper";

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

// One paper week: November 16 to 22, 2026, Eastern.
const WEEK = { periodStart: 1794805200000, periodEnd: 1795410000000 };

let storyIndex = 0;
function story(kind: string, section: string, facts: PaperStory["facts"], driverIds: string[] = []): PaperStory {
  storyIndex += 1;
  return {
    id: `${kind}.${driverIds[0] ?? "all"}.${storyIndex}`, section, kind, driverIds, facts, variant: 0, rank: 10,
  };
}

function edition(stories: PaperStory[], extra: Partial<StoredPaperEdition> = {}): StoredPaperEdition {
  return {
    issue: 2, weekKey: "2026-11-16", ...WEEK, state: "published",
    stories, records: [], standings: [], backPage: [], ...extra,
  };
}

const NAMES = new Map([["dana", "Dana Rig"], ["mo", "Mo K"], ["sam", "Sam Hollis"], ["jo", "Jo Ray"]]);

function plainOf(article: PaperArticle | undefined, names: ReadonlyMap<string, string> = NAMES) {
  if (!article) return undefined;
  const rendered = renderPaperArticle(article, names);
  return rendered.paragraphs.map((paragraph) => paperTextPlain(paragraph, rendered.drivers));
}

function articleOf(stored: StoredPaperEdition, key: PaperArticleKey, names: ReadonlyMap<string, string> = NAMES) {
  return buildPaperArticles(stored, names).find((article) => article.key === key);
}

describe("the bank", () => {
  test("the shipped bank is valid", () => {
    expect(PAPER_ARTICLES.version).toBe(2);
    expect(Object.keys(PAPER_ARTICLES.articles)).toEqual(
      ["lead", "driver_of_the_week", "carrier_beat", "road_and_weather", "blotter"],
    );
  });

  const broken: Array<[string, (bank: typeof articles) => void, RegExp]> = [
    ["an unknown slot", (bank) => { bank.articles.blotter.beats.claims.variants[0] = "{claim_count} claims."; },
      /names the slot "claim_count"/],
    ["a beat a paragraph lists but nobody wrote", (bank) => { bank.articles.blotter.paragraphs[0].push("bribes"); },
      /lists the beat "bribes"/],
    ["by naming a slot that is not a number", (bank) => { bank.articles.blotter.beats.crashes.by = "top_driver"; },
      /not a number slot/],
    ["a flag the builder never sets", (bank) => { (bank.articles.blotter.beats.top as { needs?: string[] }).needs = ["busy_week"]; },
      /needs the flag "busy_week"/],
    ["an unknown section", (bank) => { bank.articles.blotter.section = "police_log"; }, /unknown section "police_log"/],
    ["a plural form on a name", (bank) => {
      bank.articles.carrier_beat.beats.loads.variants[0] = "{loads_leader|carrier|carriers} moved loads.";
    }, /not a number/],
    ["a story sentence for a kind the paper cannot build", (bank) => {
      (bank.story_sentences as Record<string, unknown>).parade = { variants: ["A parade."] };
    }, /cannot build: "parade"/],
    ["a story sentence with a slot its kind lacks", (bank) => {
      bank.story_sentences.trouble_repossessed.variants[0] = "{driver} lost {truck}.";
    }, /names the slot "truck"/],
    ["a lead without its totals", (bank) => { delete (bank.articles.lead.beats as Record<string, unknown>).totals_open; },
      /no beat "totals_open"/],
    ["a missing article", (bank) => { delete (bank.articles as Record<string, unknown>).blotter; }, /no article "blotter"/],
  ];
  for (const [what, breakIt, message] of broken) {
    test(`refuses ${what}`, () => {
      const bank = clone(articles);
      breakIt(bank);
      expect(() => validatePaperArticles(bank)).toThrow(message);
    });
  }
});

describe("issue 2's plain text", () => {
  const issue2 = edition([
    story("road_weather", "road_report", { weather: "rain", count: 156, loads: 640 }),
    story("road_chain_law", "road_report", { count: 3, loads: 640 }),
    story("road_work_zones", "road_report", { count: 903, loads: 640 }),
    story("road_scales", "road_report", { count: 59, loads: 640 }),
    story("road_inspections", "road_report", { count: 59, loads: 640 }),
    story("blotter_citations", "blotter", { count: 23 }),
    story("blotter_out_of_service", "blotter", { count: 17 }),
    story("blotter_crashes", "blotter", { count: 1 }),
    story("blotter_cargo_claims", "blotter", { count: 14 }),
  ], {
    standings: [
      { carrierKey: "northstar", miles: 209_549, loads: 256, drivers: 42, onTimeRate: 94.9 },
      { carrierKey: "summit_value", miles: 70_667, loads: 70, drivers: 15, onTimeRate: 92.9 },
      { carrierKey: "great_lakes_training", miles: 67_523, loads: 111, drivers: 21, onTimeRate: 93.7 },
      { carrierKey: "prairie_link", miles: 1_548, loads: 4, drivers: 1, onTimeRate: 100 },
    ],
  });

  test("carrier beat", () => {
    const text = plainOf(articleOf(issue2, "carrier_beat"))!;
    const leader = [
      "Northstar Freight Lines ran the most miles this week: 209,549, with 42 drivers on the road.",
      "Northstar Freight Lines led the carriers this week with 209,549 miles and 42 drivers on the road.",
    ];
    const rest = " Summit Value Logistics was second with 70,667 miles, 138,882 miles behind."
      + " Great Lakes Training Transport finished third, 3,144 miles behind Summit Value Logistics."
      + " Among carriers with at least 10 loads, Northstar Freight Lines was on time most often, 94.9 percent.";
    expect(text).toHaveLength(1);
    expect(leader.map((first) => first + rest)).toContain(text[0]);
    expect(CARRIER_ON_TIME_MIN_LOADS).toBe(10);
  });

  test("road and weather", () => {
    const text = plainOf(articleOf(issue2, "road_and_weather"))!;
    const weather = [
      "Drivers met rain more than any other weather, on 156 loads.",
      "The weather drivers met most was rain, on 156 loads.",
    ];
    const rest = " Chain laws covered 3 loads. Drivers passed 903 work zones and 59 open scales."
      + " Inspectors found nothing wrong at 59 inspections.";
    expect(text).toHaveLength(1);
    expect(weather.map((first) => first + rest)).toContain(text[0]);
  });

  test("blotter", () => {
    expect(plainOf(articleOf(issue2, "blotter"))).toEqual([
      "Troopers wrote 23 citations this week. Inspectors put 17 trucks out of service."
        + " Troopers logged one crash on the accident register. Shippers filed 14 claims for damaged cargo.",
    ]);
  });

  test("the absorbing articles mark every sentence required and list what they replace", () => {
    const road = articleOf(issue2, "road_and_weather")!;
    expect(road.absorbs).toHaveLength(5);
    expect(road.paragraphs.flat().every((sentence) => sentence.required)).toBe(true);
    expect(articleOf(issue2, "carrier_beat")!.paragraphs.flat().every((sentence) => !sentence.required)).toBe(true);
    expect(articleOf(issue2, "carrier_beat")!.absorbs).toEqual([]);
  });
});

describe("singular and plural", () => {
  test("one of each", () => {
    const stored = edition([
      story("week_totals", "front_page", { drivers: 1, loads: 1, miles: 412 }),
      story("blotter_citations", "blotter", { count: 1 }),
      story("blotter_out_of_service", "blotter", { count: 1 }),
      story("blotter_crashes", "blotter", { count: 2 }),
      story("blotter_cargo_claims", "blotter", { count: 1 }),
      story("road_chain_law", "road_report", { count: 1, loads: 4 }),
      story("road_work_zones", "road_report", { count: 1, loads: 4 }),
    ]);
    expect(plainOf(articleOf(stored, "lead"))).toEqual(["On the road this week, 1 driver delivered 1 load over 412 miles."]);
    expect(plainOf(articleOf(stored, "blotter"))).toEqual([
      "Troopers wrote 1 citation this week. Inspectors put 1 truck out of service."
        + " Troopers logged 2 crashes on the accident register. Shippers filed 1 claim for damaged cargo.",
    ]);
    expect(plainOf(articleOf(stored, "road_and_weather"))).toEqual(["A chain law covered one load. Drivers passed 1 work zone."]);
  });

  test("{when} follows the edition's weeks", () => {
    const stored = edition([story("blotter_citations", "blotter", { count: 4 })],
      { periodStart: WEEK.periodStart - 7 * 86_400_000 });
    expect(plainOf(articleOf(stored, "blotter"))).toEqual(["Troopers wrote 4 citations in the last two weeks."]);
  });

  test("a single carrier", () => {
    const stored = edition([], { standings: [{ carrierKey: "northstar", miles: 1200, loads: 1, drivers: 1 }] });
    expect(plainOf(articleOf(stored, "carrier_beat"))).toEqual([
      "Northstar Freight Lines was the only carrier with a driver on the road: 1,200 miles over 1 load.",
    ]);
  });
});

describe("the lead", () => {
  const totals = () => story("week_totals", "front_page", { drivers: 22, loads: 98, miles: 44_320 });

  test("big news first, the rest next, totals and firsts last", () => {
    const stored = edition([
      story("mile_club", "front_page", { mark: 1_000_000 }, ["dana"]),
      story("own_authority", "front_page", {}, ["sam"]),
      story("game_release", "front_page", { version: "1.9.8" }),
      totals(),
      story("first_into_city", "firsts", { city: "aberdeen_sd_us" }, ["mo"]),
      story("first_into_city", "firsts", { city: "abilene_tx_us" }, ["jo"]),
    ]);
    const lead = articleOf(stored, "lead")!;
    expect(plainOf(lead)).toEqual([
      "Dana Rig passed 1,000,000 miles this week.",
      "Sam Hollis got their own authority this week. Freight Fate 1.9.8 came out this week.",
      "In all, 22 drivers delivered 98 loads over 44,320 miles. First deliveries on this paper's record reached 2 cities.",
    ]);
    expect(lead.driverIds).toEqual(["dana", "sam"]);
    expect(lead.absorbs).toEqual(stored.stories.slice(0, 4).map((row) => row.id));
    expect(lead.link).toEqual({
      href: "https://github.com/orinks-games/Freight-Fate/releases/tag/v1.9.8", label: "Release notes for Freight Fate 1.9.8",
    });
  });

  test("a front-page story with no sentence stays out of the lead", () => {
    const first = story("first_into_city", "front_page", { city: "aberdeen_sd_us" }, ["mo"]);
    const lead = articleOf(edition([first, totals()]), "lead")!;
    expect(lead.absorbs).not.toContain(first.id);
    expect(plainOf(lead)).toEqual([
      "On the road this week, 22 drivers delivered 98 loads over 44,320 miles."
        + " One city took its first delivery on this paper's record.",
    ]);
  });

  test("a driver who is no longer nameable drops out, and the lead falls back to totals", () => {
    const stored = edition([story("mile_club", "front_page", { mark: 1_000_000 }, ["gone"]), totals()]);
    expect(plainOf(articleOf(stored, "lead"))).toEqual([
      "On the road this week, 22 drivers delivered 98 loads over 44,320 miles.",
    ]);
    expect(articleOf(stored, "lead")!.absorbs).toEqual([stored.stories[1].id]);
  });

  test("no big news and no totals, no lead", () => {
    expect(articleOf(edition([story("first_into_city", "firsts", { city: "aberdeen_sd_us" }, ["mo"])]), "lead"))
      .toBeUndefined();
  });

  test("pulled stories do not count", () => {
    const pulled = { ...story("own_authority", "front_page", {}, ["sam"]), pulled: true };
    expect(articleOf(edition([pulled, totals()]), "lead")!.absorbs).not.toContain(pulled.id);
  });
});

describe("the Driver of the week", () => {
  const feature = { driverId: "jo", miles: 3880, deliveries: 11, onTime: 11, newCities: 0, carrierKey: "prairie_link" };

  test("needs a stored pick who is nameable now", () => {
    expect(articleOf(edition([]), "driver_of_the_week")).toBeUndefined();
    expect(articleOf(edition([], { feature }), "driver_of_the_week", new Map([["dana", "Dana Rig"]]))).toBeUndefined();
    expect(articleOf(edition([], { feature }), "driver_of_the_week")).toBeDefined();
  });

  test("every beat it can fill, at most four sentences a paragraph", () => {
    const stored = edition([
      story("most_miles", "records", { miles: 3880, deliveries: 11 }, ["jo"]),
      story("most_deliveries", "records", { count: 11 }, ["jo"]),
      story("best_on_time", "records", { count: 11 }, ["jo"]),
      story("longest_haul", "records", { miles: 2118 }, ["jo"]),
      story("heaviest_load", "records", { weight: 44_000 }, ["jo"]),
      story("first_into_city", "firsts", { city: "aberdeen_sd_us", miles: 900 }, ["jo"]),
      story("first_into_city", "firsts", { city: "abilene_tx_us", miles: 1200 }, ["jo"]),
      story("first_into_city", "firsts", { city: "akron_oh_us", miles: 300 }, ["jo"]),
      story("rare_achievement", "achievements", { achievement: "all_regions", holders: 3 }, ["jo"]),
      story("promotion", "driver_news", { title: "Solo Company Driver", level: 6 }, ["jo"]),
      story("mile_club", "driver_news", { mark: 100_000 }, ["jo"]),
      story("most_miles", "records", { miles: 1, deliveries: 1 }, ["dana"]),
    ], { feature });
    const article = articleOf(stored, "driver_of_the_week", NAMES)!;
    expect(article.paragraphs.map((paragraph) => paragraph.length)).toEqual([4, 3, 3]);
    const text = plainOf(article)!;
    expect(text[0]).toMatch(/^Jo Ray (delivered 11 loads this week and drove 3,880 miles|drove 3,880 miles this week, over 11 loads)\. /);
    expect(text[0]).toContain("They drive for Prairie Link Regional. They ran the most miles of any driver."
      + " They delivered the most loads of any driver.");
    expect(text[0]).not.toContain("on time");
    expect(text[1]).toMatch(/^Their longest haul was the longest anyone ran: 2,118 miles\. They delivered the heaviest load, 44,000 pounds\./);
    expect(text[1]).toContain("into 3 cities, Abilene, Texas among them.");
    expect(text[2]).toMatch(/^They earned All Regions|^They earned/);
    expect(text[2]).toContain("which 3 drivers hold.");
    expect(article.driverIds).toEqual(["jo"]);
    // The promotion and the mile mark tell Driver news stories, so they take
    // their place and are required; records, firsts and rare achievements stay.
    const promotion = stored.stories.find((row) => row.kind === "promotion")!;
    const mileClub = stored.stories.find((row) => row.kind === "mile_club")!;
    expect(article.absorbs).toEqual([promotion.id, mileClub.id]);
    expect(article.paragraphs.map((paragraph) => paragraph.map((sentence) => sentence.required)))
      .toEqual([[false, false, false, false], [false, false, false], [false, true, true]]);
  });

  test("a Driver news beat the four-sentence cap drops absorbs nothing; only the endorsement named is absorbed", () => {
    const stored = edition([
      story("most_miles", "records", { miles: 3880, deliveries: 11 }, ["jo"]),
      story("most_deliveries", "records", { count: 11 }, ["jo"]),
      story("rare_achievement", "achievements", { achievement: "all_regions", holders: 3 }, ["jo"]),
      story("promotion", "driver_news", { title: "Solo Company Driver", level: 6 }, ["jo"]),
      story("mile_club", "driver_news", { mark: 100_000 }, ["jo"]),
      story("delivery_club", "driver_news", { mark: 500 }, ["jo"]),
      story("endorsement", "driver_news", { endorsement: "hazmat" }, ["jo"]),
      story("endorsement", "driver_news", { endorsement: "doubles_triples" }, ["jo"]),
    ], { feature });
    const article = articleOf(stored, "driver_of_the_week")!;
    expect(article.paragraphs.at(-1)).toHaveLength(4);
    const kinds = article.absorbs.map((id) => stored.stories.find((row) => row.id === id)!.kind);
    expect(kinds).toEqual(["promotion", "mile_club", "delivery_club"]);
    expect(plainOf(article)!.at(-1)).not.toContain("credential");

    const two = edition(stored.stories.filter((row) => !["promotion", "mile_club", "delivery_club", "rare_achievement"].includes(row.kind)),
      { feature });
    const named = articleOf(two, "driver_of_the_week")!;
    expect(named.absorbs).toHaveLength(1);
    const absorbed = two.stories.find((row) => row.id === named.absorbs[0])!;
    // The first by label is the one named: doubles, before hazmat.
    expect(absorbed.facts.endorsement).toBe("doubles_triples");
    expect(plainOf(named)!.at(-1)).toContain("They earned a new credential: doubles.");
    expect(named.paragraphs.at(-1)!.filter((sentence) => sentence.required)).toHaveLength(1);
  });

  test("new cities only when there are no firsts", () => {
    const stored = edition([], { feature: { ...feature, newCities: 1 } });
    expect(plainOf(articleOf(stored, "driver_of_the_week"))![1]).toBe("One of their deliveries went to a city that was new to them.");
  });
});

describe("the Blotter's most citations", () => {
  const base = () => [story("blotter_citations", "blotter", { count: 9 })];

  test("names a clear leader with two or more", () => {
    const stored = edition([...base(), story("trouble_citations", "blotter", { count: 3 }, ["mo"]),
      story("trouble_citations", "blotter", { count: 1 }, ["sam"])]);
    expect(plainOf(articleOf(stored, "blotter"))).toEqual(["Troopers wrote 9 citations this week. Mo K picked up the most citations, 3."]);
    // The leader's own citations story is told by the article; the rest stay listed.
    expect(articleOf(stored, "blotter")!.absorbs).toEqual([stored.stories[0].id, stored.stories[1].id]);
  });

  test("names nobody on a tie, on one citation, or once the leader is not nameable", () => {
    const tie = edition([...base(), story("trouble_citations", "blotter", { count: 3 }, ["mo"]),
      story("trouble_citations", "blotter", { count: 3 }, ["sam"])]);
    const one = edition([...base(), story("trouble_citations", "blotter", { count: 1 }, ["mo"])]);
    const gone = edition([...base(), story("trouble_citations", "blotter", { count: 3 }, ["gone"])]);
    for (const stored of [tie, one, gone]) {
      expect(plainOf(articleOf(stored, "blotter"))).toEqual(["Troopers wrote 9 citations this week."]);
      expect(articleOf(stored, "blotter")!.absorbs).toEqual([stored.stories[0].id]);
    }
  });
});

describe("the rendered edition", () => {
  test("carries articles with names as they are now", () => {
    const stored = edition([story("mile_club", "front_page", { mark: 1_000_000 }, ["dana"])]);
    const rendered = renderPaperEditionWithArticles(stored, NAMES);
    expect(rendered.articles).toEqual([{
      key: "lead", section: "front_page", paragraphs: ["{@dana} passed 1,000,000 miles this week."],
      drivers: [{ driverId: "dana", displayName: "Dana Rig" }], absorbs: [stored.stories[0].id],
    }]);
    expect(rendered.stories).toHaveLength(1);
  });
});

describe("picking the Driver of the week", () => {
  const candidate = (driverId: string, deliveries = 5, miles = 2000, lastFeatureIssue?: number) => ({
    driverId, week: { ranked: true, deliveries, miles }, ...(lastFeatureIssue === undefined ? {} : { lastFeatureIssue }),
  });
  const named = (kind: string, driverId: string) => ({ kind, driverIds: [driverId] });

  test("scores by the stories, capping firsts and rare achievements at 5", () => {
    const stories = [
      named("most_miles", "a"), named("promotion", "a"),
      ...Array.from({ length: 7 }, () => named("first_into_city", "a")),
      ...Array.from({ length: 2 }, () => named("rare_achievement", "a")),
      named("new_hires", "a"), { kind: "most_miles", driverIds: ["a", "b"] },
    ];
    expect(featureScore("a", stories)).toBe(3 + 2 + 5 + 2);
  });

  test("the highest score of 3 or more wins", () => {
    const stories = [named("most_miles", "a"), named("promotion", "b"), named("endorsement", "b")];
    expect(pickFeatureDriver([candidate("a"), candidate("b")], stories)?.driverId).toBe("b");
    expect(pickFeatureDriver([candidate("a")], [named("promotion", "a")])).toBeNull();
  });

  test("skips too few deliveries, unranked weeks, serious trouble and last issue's driver", () => {
    const stories = [named("most_miles", "a"), named("trouble_crashes", "a"), named("most_deliveries", "b"),
      named("best_on_time", "c"), named("longest_haul", "d"), named("heaviest_load", "e")];
    const candidates = [candidate("a"), candidate("b", 2), { ...candidate("c"), week: { ranked: false, deliveries: 5, miles: 1 } },
      candidate("d"), candidate("e")];
    expect(pickFeatureDriver(candidates, stories, "d")?.driverId).toBe("e");
  });

  test("ties go to the driver featured longest ago, then more miles, then the lower id", () => {
    const stories = [named("most_miles", "a"), named("longest_haul", "b"), named("heaviest_load", "c")];
    expect(pickFeatureDriver([candidate("a", 5, 9000, 4), candidate("b", 5, 100, 2)], stories)?.driverId).toBe("b");
    expect(pickFeatureDriver([candidate("a", 5, 100), candidate("b", 5, 900)], stories)?.driverId).toBe("b");
    expect(pickFeatureDriver([candidate("c", 5, 900), candidate("b", 5, 900)], stories)?.driverId).toBe("b");
  });
});
