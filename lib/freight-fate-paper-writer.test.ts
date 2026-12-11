import { describe, expect, it } from "vitest";
import {
  PAPER_WRITERS,
  WRITER_MAX_TOKENS,
  WRITER_MODEL,
  WRITER_TEMPERATURE,
  checkWriterPiece,
  parseWriterText,
  sheetFingerprint,
  validatePaperWriters,
  writerMessages,
  type WriterSheet,
} from "./freight-fate-paper-writer";
import rawWriters from "@/data/freight-fate-paper-writers.json";

const PERIOD = "November 30 to December 6, 2026";
const NO_CATALOG = new Set<string>();
const DENVER = new Set(["Denver"]);

function sheet(fields: Partial<WriterSheet> & Pick<WriterSheet, "article">): WriterSheet {
  return { issue: 2, when: "this week", period: PERIOD, must: [], may: [], tags: [], quotes: false, ...fields };
}

const LEAD = sheet({
  article: "lead",
  tags: ["[D1]"],
  must: [
    "[D1] made the first delivery on this paper's record into 3 towns: Thompson, Manitoba, Gatineau, Quebec and Vancouver, British Columbia.",
    "In all, 113 drivers delivered 671 loads over 459,663 miles.",
  ],
  may: ["Drivers met rain more than any other weather, on 156 loads."],
});
const LEAD_PIECE = [
  "[D1] spent the week putting new towns in the record. Thompson, Gatineau and Vancouver each took a first delivery, all three from the same truck. In all, 113 drivers delivered 671 loads over 459,663 miles. Rain met 156 of those loads, which is December doing its job.",
];

const OPINION = sheet({
  article: "opinion",
  may: [
    "Prairie Link Regional: 1,548 miles, 4 loads, 1 driver on the road, 100 percent on time.",
    "Northstar Freight Lines: 209,549 miles, 256 loads, 42 drivers on the road, 94.9 percent on time.",
    "Drivers passed 903 work zones and 59 open scales.",
  ],
});
const OPINION_PIECE = [
  "I see Prairie Link Regional put one driver on the road this week and finished 100 percent on time. Four loads, 1,548 miles, not a minute late. My dog Biscuit has never been late for supper either, and there is only one of him.",
  "Meanwhile drivers passed 903 work zones. I would like to meet the man who has seen one finished.",
];

const CARRIER = sheet({
  article: "carrier_beat",
  may: [
    "Northstar Freight Lines ran the most miles this week: 209,549, with 42 drivers on the road.",
    "Summit Value Logistics was second with 70,667 miles, 138,882 behind.",
    "Great Lakes Training Transport finished 3,144 miles back of Summit Value Logistics.",
    "Great Lakes Training Transport: 67,523 miles, 111 loads, 21 drivers on the road, 93.7 percent on time.",
    "Summit Value Logistics: 70,667 miles, 70 loads, 15 drivers on the road, 92.9 percent on time.",
  ],
});
const CARRIER_PIECE = [
  "Northstar Freight Lines is running away with it: 209,549 miles and 42 drivers on the road. The real game is for second. Summit Value Logistics holds it by 3,144 miles, but Great Lakes Training Transport moved more freight, 111 loads to 70. Second place is anybody's.",
];

const DRIVER = sheet({
  article: "driver_of_the_week",
  tags: ["[D1]"],
  may: [
    "[D1] drove 39,593 miles this week, over 31 loads.",
    "They made the first delivery on this paper's record into 18 towns, Truro, Nova Scotia and Homer, Alaska among them.",
    "Northstar Freight Lines promoted them to Road Test Examiner, level 33.",
  ],
});
const DRIVER_PIECE = [
  "This week's most traveled guest was [D1], received in 18 towns that had never before taken a delivery, from Truro, Nova Scotia to Homer, Alaska. The itinerary ran 39,593 miles. Northstar Freight Lines marked the occasion with a promotion to Road Test Examiner, level 33.",
];

const BLOTTER = sheet({
  article: "blotter",
  must: [
    "Troopers wrote 23 citations this week.",
    "Inspectors put 17 trucks out of service.",
    "One crash went on the accident register.",
    "Shippers filed 14 claims for damaged cargo.",
  ],
});
const BLOTTER_PIECE = [
  "Troopers wrote 23 citations this week. Inspectors put 17 trucks out of service, and shippers filed 14 claims for cargo that arrived in worse shape than it left. One crash went on the accident register. This desk reminds drivers that the brake pedal is the wide one.",
];

const QUOTE_LEAD = sheet({
  article: "lead",
  quotes: true,
  tags: ["[D1]"],
  must: [
    "[D1] passed 1,000,000 miles this week, over 1,204 deliveries.",
    "In all, 113 drivers delivered 671 loads over 459,663 miles.",
  ],
});
const QUOTE_SENTENCE = '"That is a lot of coffee," said Della, who runs Della\'s Blue Plate Diner.';
const QUOTE_PIECE = [
  "[D1] passed 1,000,000 miles this week. It took 1,204 deliveries to get there.",
  `${QUOTE_SENTENCE} In all, 113 drivers delivered 671 loads over 459,663 miles.`,
];

const SAMPLES: { name: string; sheet: WriterSheet; piece: string[]; paragraphs?: [number, number] }[] = [
  { name: "lead", sheet: LEAD, piece: LEAD_PIECE, paragraphs: [1, 3] },
  { name: "opinion", sheet: OPINION, piece: OPINION_PIECE },
  { name: "carrier beat", sheet: CARRIER, piece: CARRIER_PIECE },
  { name: "driver of the week", sheet: DRIVER, piece: DRIVER_PIECE, paragraphs: [1, 3] },
  { name: "blotter", sheet: BLOTTER, piece: BLOTTER_PIECE },
  { name: "lead with a quote", sheet: QUOTE_LEAD, piece: QUOTE_PIECE },
];

function reasons(s: WriterSheet, piece: string[], options: { catalog?: Set<string>; paragraphs?: [number, number] } = {}) {
  const result = checkWriterPiece(s, piece, { catalogWords: options.catalog ?? NO_CATALOG, paragraphs: options.paragraphs });
  return result.ok ? [] : result.reasons;
}

/** The Blotter sample with one sentence swapped for another. */
function blotterWith(extra: string): string[] {
  return [`${BLOTTER_PIECE[0]} ${extra}`];
}

describe("the writers file", () => {
  it("is the validated copy", () => {
    expect(PAPER_WRITERS.paper).toBe("The Mile Marker");
    expect(Object.keys(PAPER_WRITERS.pieces).sort()).toEqual(
      ["blotter", "carrier_beat", "driver_of_the_week", "lead", "opinion", "road_and_weather"].sort(),
    );
  });

  it("needs the disclosure's title", () => {
    expect(PAPER_WRITERS.version).toBe(2);
    expect(PAPER_WRITERS.disclosure_title).toBe("About the writers");
    const bad = structuredClone(rawWriters) as Record<string, unknown>;
    delete bad.disclosure_title;
    expect(() => validatePaperWriters(bad)).toThrow(/disclosure_title/);
  });

  it("refuses a piece whose writer does not exist", () => {
    const bad = structuredClone(rawWriters) as { pieces: Record<string, { writer: string }> };
    bad.pieces.lead.writer = "nobody";
    expect(() => validatePaperWriters(bad)).toThrow(/nobody/);
  });

  it("refuses a paragraph range that runs backwards", () => {
    const bad = structuredClone(rawWriters) as { pieces: Record<string, { paragraphs: number[] }> };
    bad.pieces.lead.paragraphs = [3, 2];
    expect(() => validatePaperWriters(bad)).toThrow(/paragraphs/);
  });

  it("refuses an empty rule or banned entry", () => {
    const rules = structuredClone(rawWriters) as { rules: string[] };
    rules.rules.push(" ");
    expect(() => validatePaperWriters(rules)).toThrow(/rules/);
    const banned = structuredClone(rawWriters) as { banned: string[] };
    banned.banned.push("");
    expect(() => validatePaperWriters(banned)).toThrow(/banned/);
  });

  it("names the model and its limits", () => {
    expect(WRITER_MODEL).toBe("@cf/meta/llama-3.3-70b-instruct-fp8-fast");
    expect(WRITER_MAX_TOKENS).toBe(450);
    expect(WRITER_TEMPERATURE).toBe(0.6);
  });
});

describe("the approved samples", () => {
  for (const sample of SAMPLES) {
    it(`passes: ${sample.name}`, () => {
      expect(reasons(sample.sheet, sample.piece, { paragraphs: sample.paragraphs })).toEqual([]);
    });
    it(`passes with Denver in the catalog: ${sample.name}`, () => {
      expect(reasons(sample.sheet, sample.piece, { catalog: DENVER, paragraphs: sample.paragraphs })).toEqual([]);
    });
  }

  it("fails the quote when a driver says it", () => {
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, '"That is a lot of coffee," said [D1].')];
    const found = reasons(QUOTE_LEAD, piece);
    expect(found).toContain("The sentence with the quote must name exactly one person from the list of people you may quote.");
    expect(found).toContain("A driver never speaks. Take the driver tag out of the sentence with the quote.");
  });
});

describe("each check fails what it should", () => {
  it("a number not in the facts", () => {
    expect(reasons(BLOTTER, blotterWith("Drivers paid 4,000 in fines."))).toContain("The number 4,000 is not in the facts.");
  });

  it("twice and thirteen", () => {
    expect(reasons(BLOTTER, blotterWith("Inspectors worked twice as hard."))).toContain(
      'Do not write "twice". Use only the numbers in the facts, written as they are given.',
    );
    expect(reasons(BLOTTER, blotterWith("Thirteen scales were open."))[0]).toMatch(/"thirteen"/);
  });

  it("other words for amounts", () => {
    for (const word of ["dozens", "doubled", "half", "Twenty-one", "hundreds"]) {
      expect(reasons(BLOTTER, blotterWith(`Drivers saw ${word} of trucks.`)).join(" ")).toMatch(/Do not write/);
    }
  });

  it("a spelled number not in the facts", () => {
    expect(reasons(BLOTTER, blotterWith("Drivers saw nine scales."))).toContain("The number nine is not in the facts.");
  });

  it("a made-up town inside a sentence", () => {
    expect(reasons(BLOTTER, blotterWith("The worst of it was near Springfield."))).toContain(
      "The name Springfield is not in the facts.",
    );
  });

  it("a catalog town opening a sentence", () => {
    const piece = blotterWith("Denver had the most of it.");
    expect(reasons(BLOTTER, piece)).toEqual([]);
    expect(reasons(BLOTTER, piece, { catalog: DENVER })).toContain("The name Denver is not in the facts.");
  });

  it("a catalog word the instructions use in lower case may open a sentence", () => {
    const plain = sheet({
      article: "blotter",
      must: ["Troopers wrote 23 citations this week.", "Inspectors put 17 trucks out of service."],
    });
    const catalog = new Set(["A", "In", "The", "One", "Akron"]);
    const base = "Troopers wrote 23 citations this week. Inspectors put 17 trucks out of service.";
    for (const opener of ["A scale stayed open late.", "In town the lines ran long.", "The scales kept busy.", "One scale stayed open late."]) {
      expect(reasons(plain, [`${base} ${opener}`], { catalog })).toEqual([]);
    }
    expect(reasons(plain, [`${base} Akron took the week.`], { catalog })).toContain("The name Akron is not in the facts.");
  });

  it("two capitalized words opening a sentence", () => {
    expect(reasons(BLOTTER, blotterWith("Salt Lake had the most of it."))).toEqual([
      "The name Salt is not in the facts.",
      "The name Lake is not in the facts.",
    ]);
  });

  it("an unknown driver tag, and brackets outside a tag", () => {
    expect(reasons(LEAD, [`${LEAD_PIECE[0]} [D2] helped.`], { paragraphs: [1, 3] })).toContain(
      "The driver tag [D2] is not in the facts. Use only the tags given.",
    );
    expect(reasons(LEAD, [`${LEAD_PIECE[0]} The [record] stands.`], { paragraphs: [1, 3] })).toContain(
      "Do not use square brackets.",
    );
  });

  it("a quotation mark where nobody may be quoted", () => {
    expect(reasons(BLOTTER, blotterWith('Clear roads, "mostly" anyway.'))).toContain(
      "Do not quote anyone, and use no quotation marks.",
    );
  });

  it("a quote when the sheet allows none", () => {
    const found = reasons(BLOTTER, blotterWith('"Slow down," said Della.'));
    expect(found).toContain("Do not quote anyone, and use no quotation marks.");
    expect(found).toContain('Do not write "said". Nobody is quoted in this piece.');
  });

  it("said with no quote", () => {
    expect(reasons(BLOTTER, blotterWith("Della said the coffee was hot."))).toContain(
      'Do not write "said". Nobody is quoted in this piece.',
    );
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, "Della said it was a lot of coffee.")];
    expect(reasons(QUOTE_LEAD, piece)).toContain('Write "said" only in a sentence that quotes a person from the list.');
  });

  it("a source's role that names another source's place", () => {
    const june = '"The pie case was empty by noon," said June, a driver who grew up waiting tables at Della\'s Blue Plate Diner.';
    expect(reasons(QUOTE_LEAD, [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, june)])).toEqual([]);
  });

  it("a possessive names nobody", () => {
    const cook = '"The pie case was empty by noon," said Della\'s cook.';
    expect(reasons(QUOTE_LEAD, [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, cook)])).toContain(
      "The sentence with the quote must name exactly one person from the list of people you may quote.",
    );
  });

  for (const source of PAPER_WRITERS.sources) {
    it(`a quote from ${source.name}, with the role as written`, () => {
      const sentence = `"The road was quiet," said ${source.name}, ${source.role}.`;
      expect(reasons(QUOTE_LEAD, [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, sentence)])).toEqual([]);
    });
  }

  it("a quote with no source named", () => {
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, '"That is a lot of coffee," said a waitress.')];
    expect(reasons(QUOTE_LEAD, piece)).toContain(
      "The sentence with the quote must name exactly one person from the list of people you may quote.",
    );
  });

  it("a quote naming two sources", () => {
    const piece = [
      QUOTE_PIECE[0],
      QUOTE_PIECE[1].replace(QUOTE_SENTENCE, '"That is a lot of coffee," said Della, with Walt at the counter.'),
    ];
    expect(reasons(QUOTE_LEAD, piece)).toContain(
      "The sentence with the quote must name exactly one person from the list of people you may quote.",
    );
  });

  it("a quote in a sentence with a driver tag", () => {
    const piece = [
      QUOTE_PIECE[0],
      QUOTE_PIECE[1].replace(QUOTE_SENTENCE, '"That is a lot of coffee," said Della, pouring for [D1].'),
    ];
    expect(reasons(QUOTE_LEAD, piece)).toContain("A driver never speaks. Take the driver tag out of the sentence with the quote.");
  });

  it("two quotes", () => {
    const piece = [QUOTE_PIECE[0], `${QUOTE_PIECE[1]} "Pie is ready," said Della.`];
    const found = reasons(QUOTE_LEAD, piece);
    expect(found).toContain("Quote one person one time: one pair of quotation marks, inside one sentence.");
  });

  it("said a second time outside the quote", () => {
    const piece = [`${QUOTE_PIECE[0]} Walt said nothing.`, QUOTE_PIECE[1]];
    expect(reasons(QUOTE_LEAD, piece)).toContain('Write "said" only once, in the sentence with the quote.');
  });

  it("a quote over 25 words", () => {
    const long = Array.from({ length: 26 }, () => "coffee").join(" ");
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, `"${long}," said Della.`)];
    expect(reasons(QUOTE_LEAD, piece)).toContain("A quote may hold at most 25 words.");
  });

  it("an unmatched quotation mark", () => {
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, '"That is a lot of coffee, said Della.')];
    expect(reasons(QUOTE_LEAD, piece)).toContain("Quote one person one time: one pair of quotation marks, inside one sentence.");
  });

  it("curly quotation marks count as quotation marks", () => {
    const piece = [QUOTE_PIECE[0], QUOTE_PIECE[1].replace(QUOTE_SENTENCE, "“That is a lot of coffee,” said Della.")];
    expect(reasons(QUOTE_LEAD, piece)).toEqual([]);
    expect(reasons(BLOTTER, blotterWith("“Slow,” anyway."))).toContain(
      "Do not quote anyone, and use no quotation marks.",
    );
  });

  it("a dash, a semicolon, a question mark and a percent sign", () => {
    expect(reasons(BLOTTER, blotterWith("The scales were busy — very busy."))).toContain("Do not use dashes.");
    expect(reasons(BLOTTER, blotterWith("The scales were busy - very busy."))).toContain(
      "Do not use dashes. A hyphen may only join two words.",
    );
    expect(reasons(BLOTTER, blotterWith("The scales were busy; very busy."))).toContain("Do not use semicolons.");
    expect(reasons(BLOTTER, blotterWith("Who knew?"))).toContain("Do not use question marks.");
    expect(reasons(BLOTTER, blotterWith("Rain fell!"))).toContain("Do not use exclamation marks.");
    expect(reasons(BLOTTER, blotterWith("Rain fell (mostly)."))).toContain("Do not use parentheses.");
    expect(reasons(BLOTTER, blotterWith("Rain fell on 14% of them."))).toContain(
      "Do not use the percent sign. Write percent as a word.",
    );
    expect(reasons(BLOTTER, blotterWith("A well-kept truck passes."))).toEqual([]);
  });

  it("a banned phrase, in any case", () => {
    expect(reasons(BLOTTER, blotterWith("At The End Of The Day, the scales closed."))).toContain(
      'Do not write "at the end of the day".',
    );
    expect(reasons(BLOTTER, blotterWith("The players drove."))).toContain('Do not write "players".');
  });

  it("a banned word only as a whole word", () => {
    // "epic" is banned; "epicenter" is not.
    expect(reasons(BLOTTER, blotterWith("The epicenter was the scale."))).toEqual([]);
  });

  it("he in a sentence with a driver tag", () => {
    expect(reasons(LEAD, [`${LEAD_PIECE[0]} [D1] said nothing, but he drove on.`], { paragraphs: [1, 3] })).toContain(
      "A driver is they, never he or she. Fix this sentence: [D1] said nothing, but he drove on.",
    );
    expect(reasons(LEAD, [`${LEAD_PIECE[0]} [D1] kept her truck clean.`], { paragraphs: [1, 3] }).join(" ")).toMatch(
      /they, never he or she/,
    );
  });

  it("a missing required number and tag", () => {
    const piece = ["Troopers wrote 23 citations this week. Inspectors put 17 trucks out of service. One crash went on the register."];
    expect(reasons(BLOTTER, piece)).toContain("The piece leaves out the number 14, from a fact you must include.");
    const lead = [LEAD_PIECE[0].replace("[D1] spent", "Somebody spent")];
    expect(reasons(LEAD, lead, { paragraphs: [1, 3] })).toContain(
      "The piece leaves out the driver [D1], from a fact you must include.",
    );
  });

  it("fewer than two numbers when nothing is required", () => {
    expect(reasons(OPINION, ["Meanwhile drivers passed 903 work zones.", "I would like to meet the man who has seen one finished."])).toContain(
      "Use at least two numbers from the facts.",
    );
  });

  it("too many paragraphs", () => {
    expect(reasons(BLOTTER, [...BLOTTER_PIECE, "This desk is closed."])).toContain(
      "The piece must be 1 paragraph, and it has 2.",
    );
  });

  it("a paragraph over 480 characters", () => {
    const filler = " The road was long and the scales were open.".repeat(8);
    expect(reasons(BLOTTER, [`${BLOTTER_PIECE[0]}${filler}`])).toContain(
      "Paragraph 1 is too long. Keep each paragraph under 480 characters.",
    );
  });

  it("a piece over 1,200 characters", () => {
    let para = "The road was long.";
    while (para.length + 19 <= 479) para += " The road was long.";
    const piece = [`${LEAD_PIECE[0]}`, para, para];
    expect(reasons(LEAD, piece)).toContain("The piece is too long. Keep it under 1,200 characters.");
  });

  it("a sentence over 40 words", () => {
    const long = `Drivers ${Array.from({ length: 40 }, () => "drove").join(" ")}.`;
    expect(reasons(BLOTTER, blotterWith(long)).join(" ")).toMatch(/over 40 words/);
  });

  it("a sentence opening with a digit", () => {
    expect(reasons(BLOTTER, ["23 citations went out this week. Inspectors put 17 trucks out of service, and shippers filed 14 claims. One crash went on the accident register."])).toContain(
      "This sentence starts with a number: 23 citations went out this week.",
    );
  });

  it("collects every reason, not the first", () => {
    const found = reasons(BLOTTER, ["Who knew? Drivers paid 4,000 in fines near Springfield."]);
    expect(found.length).toBeGreaterThanOrEqual(4);
  });
});

describe("writerMessages", () => {
  const banned = PAPER_WRITERS.banned;

  function outsideRules(content: string, quotes: boolean): string {
    let rest = content;
    const rules = [...PAPER_WRITERS.rules, ...(quotes ? PAPER_WRITERS.quote_rules : [PAPER_WRITERS.no_quote_rule])];
    for (const rule of rules) rest = rest.replace(rule, "");
    return rest;
  }

  function bannedIn(text: string): string[] {
    return banned.filter((phrase) =>
      new RegExp(`(?<![\\p{L}\\d])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "iu").test(text),
    );
  }

  it("holds the writer's voice, the rules and the facts", () => {
    const [system, user] = writerMessages(BLOTTER);
    expect(system.role).toBe("system");
    expect(system.content).toContain(PAPER_WRITERS.frame);
    expect(system.content).toContain("You are Gus Bracken, the Blotter.");
    for (const line of PAPER_WRITERS.writers.gus.voice) expect(system.content).toContain(line);
    for (const prop of PAPER_WRITERS.writers.gus.props) expect(system.content).toContain(`- ${prop}`);
    expect(system.content).toContain("Rules:\n1. Say the fact first.");
    expect(system.content).toContain(PAPER_WRITERS.no_quote_rule);
    expect(system.content).not.toContain("People you may quote:");
    expect(user.role).toBe("user");
    expect(user.content).toContain(PAPER_WRITERS.pieces.blotter.brief);
    expect(user.content).toContain("1 paragraph, under 70 words.");
    expect(user.content).toContain(PERIOD);
    expect(user.content).toContain("Facts you must include:\n1. Troopers wrote 23 citations this week.");
    expect(user.content).not.toContain("Other facts you may use:");
    expect(user.content.endsWith("Write the piece now.")).toBe(true);
  });

  it("says when no fact is required", () => {
    const [, user] = writerMessages(OPINION);
    expect(user.content).toContain("There are no facts you must include. Use at least two facts from the list below.");
    expect(user.content).toContain("Other facts you may use:\n- Prairie Link Regional");
    expect(user.content).toContain("2 to 3 paragraphs, each under 70 words.");
  });

  it("lists the sources only on a big-news piece", () => {
    const [system] = writerMessages(QUOTE_LEAD);
    for (const rule of PAPER_WRITERS.quote_rules) expect(system.content).toContain(rule);
    expect(system.content).not.toContain(PAPER_WRITERS.no_quote_rule);
    expect(system.content).toContain("People you may quote:\n- Della, who runs Della's Blue Plate Diner");
    expect(() => writerMessages({ ...BLOTTER, quotes: true })).toThrow(/may not quote/);
  });

  it("holds no banned entry outside the rules", () => {
    for (const s of [LEAD, OPINION, CARRIER, DRIVER, BLOTTER, QUOTE_LEAD]) {
      for (const message of writerMessages(s)) {
        expect(bannedIn(outsideRules(message.content, s.quotes))).toEqual([]);
      }
    }
  });

  it("keeps the page's disclosure line out of the prompt", () => {
    for (const message of writerMessages(QUOTE_LEAD)) expect(message.content).not.toContain(PAPER_WRITERS.disclosure);
  });

  it("adds the draft and the reasons on a retry", () => {
    const messages = writerMessages(BLOTTER, { draft: "A draft.", reasons: ["Do not use dashes.", "The number 9 is not in the facts."] });
    expect(messages.map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(messages[2].content).toBe("A draft.");
    expect(messages[3].content).toBe(
      "That draft cannot print. Problems: Do not use dashes. The number 9 is not in the facts. Write it again and fix each one.",
    );
  });
});

describe("parseWriterText", () => {
  it("drops a byline and joins wrapped lines", () => {
    const raw = "  By Gus Bracken\n\nTroopers wrote 23 citations\nthis week.\n\n\nThe brake pedal’s the wide one.  ";
    expect(parseWriterText(raw)).toEqual(["Troopers wrote 23 citations this week.", "The brake pedal's the wide one."]);
  });

  it("drops a writer's byline, with or without a title or a period", () => {
    for (const byline of ["By Ruth Calloway", "By Ruth Calloway.", "By Ruth Calloway, editor", "By Gus Bracken, the Blotter."]) {
      expect(parseWriterText(`${byline}\nTroopers wrote 23 citations.`)).toEqual(["Troopers wrote 23 citations."]);
    }
  });

  it("keeps a first line that is not a byline", () => {
    for (const line of [
      "By noon it rained.",
      "By Ruth's count it rained.",
      "By Friday the rain had moved east.",
      "By Ruth Calloway. Troopers wrote citations.",
      "By Ruth Calloway, the Blotter",
      "By Somebody Else",
      "Bystanders were few.",
    ]) {
      expect(parseWriterText(`${line}\n\nTroopers wrote 23 citations.`)).toEqual([line, "Troopers wrote 23 citations."]);
    }
  });
});

describe("sheetFingerprint", () => {
  it("is stable and follows the facts", () => {
    expect(sheetFingerprint(BLOTTER)).toBe(sheetFingerprint({ ...BLOTTER, issue: 9 }));
    expect(sheetFingerprint(BLOTTER)).toMatch(/^[0-9a-f]{16}$/);
    expect(sheetFingerprint(BLOTTER)).not.toBe(sheetFingerprint({ ...BLOTTER, must: BLOTTER.must.slice(1) }));
    expect(sheetFingerprint(LEAD)).not.toBe(sheetFingerprint({ ...LEAD, tags: ["[D1]", "[D2]"] }));
  });
});
