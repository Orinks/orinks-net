// The Mile Marker's writers: the instructions a piece is written from, and
// the checks a written piece must pass before it can print.
//
// Pure functions only. Nothing here calls a model: the weekly job sends the
// messages through the signed endpoint (app/api/freight-fate/news/write) and
// runs `checkWriterPiece` on the answer. A piece that fails goes back once
// with the reasons; a second failure prints the plain version instead.
//
// The wording lives in data/freight-fate-paper-writers.json. It is the
// director's text and is not reworded here.
import rawWriters from "@/data/freight-fate-paper-writers.json";

export const WRITER_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export const WRITER_MAX_TOKENS = 450;
export const WRITER_TEMPERATURE = 0.6;

/** What the backend knows about one piece, with driver names replaced by tags. */
export type WriterSheet = {
  /** A key of `pieces` in the writers file: "lead", "opinion" and so on. */
  article: string;
  issue: number;
  /** "this week", "in the last two weeks". */
  when: string;
  /** "November 30 to December 6, 2026". */
  period: string;
  /** Fact sentences the piece must cover. */
  must: string[];
  /** Fact sentences the piece may use. */
  may: string[];
  /** Every driver tag on the sheet: "[D1]", "[D2]". */
  tags: string[];
  /** True when the piece is big news and may quote one made-up source. */
  quotes: boolean;
};

export type PaperWriter = {
  name: string;
  title: string;
  voice: string[];
  props: string[];
  words: string[];
  numbers: string[];
};

export type PaperPiece = {
  writer: string;
  paragraphs: [number, number];
  brief: string;
  quotes?: "big_news";
};

export type PaperSource = {
  name: string;
  role: string;
  words: string[];
  numbers?: string[];
};

export type PaperWriters = {
  version: number;
  paper: string;
  frame: string;
  disclosure: string;
  /** The heading the game's reader gives the disclosure. */
  disclosure_title: string;
  writers: Record<string, PaperWriter>;
  pieces: Record<string, PaperPiece>;
  rules: string[];
  no_quote_rule: string;
  quote_rules: string[];
  sources: PaperSource[];
  banned: string[];
};

export type WriterMessage = { role: "system" | "user" | "assistant"; content: string };

export type WriterCheckOptions = {
  /** Single words that are places or carriers in the game. */
  catalogWords: ReadonlySet<string>;
  /** Overrides the piece's paragraph range from the writers file. */
  paragraphs?: [number, number];
  /** Overrides the writers file. */
  writers?: PaperWriters;
};

export type WriterCheckResult = { ok: true } | { ok: false; reasons: string[] };

// ---------------------------------------------------------------------------
// The writers file

function fail(message: string): never {
  throw new Error(`data/freight-fate-paper-writers.json: ${message}`);
}

function text(value: unknown, where: string): string {
  if (typeof value !== "string" || value.trim() === "") fail(`${where} must be a non-empty string`);
  return value;
}

function texts(value: unknown, where: string, allowEmpty = false): string[] {
  if (!Array.isArray(value)) fail(`${where} must be a list`);
  if (!allowEmpty && value.length === 0) fail(`${where} must not be empty`);
  return value.map((entry, i) => text(entry, `${where}[${i}]`));
}

function numberTexts(value: unknown, where: string): string[] {
  const list = texts(value ?? [], where, true);
  for (const entry of list) {
    if (!/^\d+(\.\d+)?$/.test(entry)) fail(`${where} holds "${entry}", which is not a number`);
  }
  return list;
}

function record(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(`${where} must be an object`);
  return value as Record<string, unknown>;
}

/** Throws on a writers file the checks cannot work from. */
export function validatePaperWriters(raw: unknown): PaperWriters {
  const file = record(raw, "the file");
  if (typeof file.version !== "number") fail("version must be a number");

  const writers: Record<string, PaperWriter> = {};
  const rawWritersRecord = record(file.writers, "writers");
  if (Object.keys(rawWritersRecord).length === 0) fail("writers must not be empty");
  for (const [key, value] of Object.entries(rawWritersRecord)) {
    const w = record(value, `writers.${key}`);
    writers[key] = {
      name: text(w.name, `writers.${key}.name`),
      title: text(w.title, `writers.${key}.title`),
      voice: texts(w.voice, `writers.${key}.voice`),
      props: texts(w.props, `writers.${key}.props`),
      words: texts(w.words, `writers.${key}.words`, true),
      numbers: numberTexts(w.numbers, `writers.${key}.numbers`),
    };
  }

  const pieces: Record<string, PaperPiece> = {};
  const rawPieces = record(file.pieces, "pieces");
  if (Object.keys(rawPieces).length === 0) fail("pieces must not be empty");
  for (const [key, value] of Object.entries(rawPieces)) {
    const p = record(value, `pieces.${key}`);
    const writer = text(p.writer, `pieces.${key}.writer`);
    if (!Object.hasOwn(writers, writer)) fail(`pieces.${key} names writer "${writer}", who is not in writers`);
    const range = p.paragraphs;
    if (
      !Array.isArray(range) ||
      range.length !== 2 ||
      !range.every((n) => Number.isInteger(n)) ||
      range[0] < 1 ||
      range[1] < range[0] ||
      range[1] > 5
    ) {
      fail(`pieces.${key}.paragraphs must be [low, high] with 1 <= low <= high <= 5`);
    }
    if (p.quotes !== undefined && p.quotes !== "big_news") fail(`pieces.${key}.quotes must be "big_news" or absent`);
    pieces[key] = {
      writer,
      paragraphs: [range[0], range[1]],
      brief: text(p.brief, `pieces.${key}.brief`),
      ...(p.quotes === "big_news" ? { quotes: "big_news" as const } : {}),
    };
  }

  if (!Array.isArray(file.sources) || file.sources.length === 0) fail("sources must not be empty");
  const sources = file.sources.map((value, i): PaperSource => {
    const s = record(value, `sources[${i}]`);
    return {
      name: text(s.name, `sources[${i}].name`),
      role: text(s.role, `sources[${i}].role`),
      words: texts(s.words, `sources[${i}].words`),
      ...(s.numbers !== undefined ? { numbers: numberTexts(s.numbers, `sources[${i}].numbers`) } : {}),
    };
  });

  return {
    version: file.version,
    paper: text(file.paper, "paper"),
    frame: text(file.frame, "frame"),
    disclosure: text(file.disclosure, "disclosure"),
    disclosure_title: text(file.disclosure_title, "disclosure_title"),
    writers,
    pieces,
    rules: texts(file.rules, "rules"),
    no_quote_rule: text(file.no_quote_rule, "no_quote_rule"),
    quote_rules: texts(file.quote_rules, "quote_rules"),
    sources,
    banned: texts(file.banned, "banned"),
  };
}

/** The validated writers file. A bad file fails `next build` here. */
export const PAPER_WRITERS: PaperWriters = validatePaperWriters(rawWriters);

function pieceFor(writers: PaperWriters, sheet: WriterSheet): { piece: PaperPiece; writer: PaperWriter } {
  if (!Object.hasOwn(writers.pieces, sheet.article)) throw new Error(`No piece named "${sheet.article}" in the writers file.`);
  const piece = writers.pieces[sheet.article];
  if (sheet.quotes && piece.quotes !== "big_news") {
    throw new Error(`The "${sheet.article}" piece may not quote anyone.`);
  }
  return { piece, writer: writers.writers[piece.writer] };
}

// ---------------------------------------------------------------------------
// The messages

function lengthLine([low, high]: [number, number]): string {
  if (low === high) return low === 1 ? "1 paragraph, under 70 words." : `${low} paragraphs, each under 70 words.`;
  return `${low} to ${high} paragraphs, each under 70 words.`;
}

/** The chat messages for one piece, and for its one retry. */
export function writerMessages(
  sheet: WriterSheet,
  retry?: { draft: string; reasons: string[] },
  writers: PaperWriters = PAPER_WRITERS,
): WriterMessage[] {
  const { piece, writer } = pieceFor(writers, sheet);

  const rules = [...writers.rules, ...(sheet.quotes ? writers.quote_rules : [writers.no_quote_rule])];
  const system = [
    writers.frame,
    "",
    `You are ${writer.name}, ${writer.title}.`,
    ...writer.voice,
    "",
    "About your own life you may mention at most one of these in a piece, and only where it fits:",
    ...writer.props.map((prop) => `- ${prop}`),
    "",
    "Rules:",
    ...rules.map((rule, i) => `${i + 1}. ${rule}`),
  ];
  if (sheet.quotes) {
    system.push("", "People you may quote:", ...writers.sources.map((s) => `- ${s.name}, ${s.role}`));
  }

  const user = [piece.brief, "", `Length: ${lengthLine(piece.paragraphs)}`, `When: ${sheet.when}, ${sheet.period}.`, ""];
  if (sheet.must.length > 0) {
    user.push("Facts you must include:", ...sheet.must.map((fact, i) => `${i + 1}. ${fact}`));
  } else {
    user.push("There are no facts you must include. Use at least two facts from the list below.");
  }
  if (sheet.may.length > 0) {
    user.push("", "Other facts you may use:", ...sheet.may.map((fact) => `- ${fact}`));
  }
  user.push("", "Write the piece now.");

  const messages: WriterMessage[] = [
    { role: "system", content: system.join("\n") },
    { role: "user", content: user.join("\n") },
  ];
  if (retry) {
    messages.push(
      { role: "assistant", content: retry.draft },
      {
        role: "user",
        content: `That draft cannot print. Problems: ${retry.reasons.join(" ")} Write it again and fix each one.`,
      },
    );
  }
  return messages;
}

// ---------------------------------------------------------------------------
// The model's answer

function straightQuotes(value: string): string {
  return value.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"');
}

/**
 * A byline: "By " and a writer's name from the writers file, then at most a
 * comma and that writer's title, and a period. "By noon it rained." stays.
 */
function isByline(line: string, writers: PaperWriters): boolean {
  const trimmed = line.trim().replace(/\.$/, "");
  return Object.values(writers.writers).some((w) => {
    const name = `By ${w.name}`;
    if (trimmed === name) return true;
    return trimmed.toLowerCase() === `${name}, ${w.title}`.toLowerCase();
  });
}

/** The model's answer as paragraphs. */
export function parseWriterText(raw: string, writers: PaperWriters = PAPER_WRITERS): string[] {
  const lines = raw.trim().replace(/[‘’ʼ]/g, "'").split(/\r?\n/);
  if (lines.length > 0 && isByline(lines[0], writers)) lines.shift();
  return lines
    .join("\n")
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .join(" "),
    )
    .filter((paragraph) => paragraph !== "");
}

/** A stable hash of the sheet's text, stored with a piece. */
export function sheetFingerprint(sheet: WriterSheet): string {
  const source = JSON.stringify([sheet.article, sheet.when, sheet.period, sheet.must, sheet.may, sheet.tags]);
  // FNV-1a, 64 bit.
  const prime = BigInt("0x100000001b3");
  const mask = BigInt("0xffffffffffffffff");
  let hash = BigInt("0xcbf29ce484222325");
  for (const byte of new TextEncoder().encode(source)) {
    hash ^= BigInt(byte);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, "0");
}

// ---------------------------------------------------------------------------
// The checks

const TAG = /\[D\d+\]/g;
const SMALL_NUMBERS: Record<string, string> = {
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
};
const NUMBER_WORDS_REFUSED = new RegExp(
  "(?<![\\p{L}\\d])(" +
    [
      "thirteen",
      "fourteen",
      "fifteen",
      "sixteen",
      "seventeen",
      "eighteen",
      "nineteen",
      "twenty",
      "thirty",
      "forty",
      "fifty",
      "sixty",
      "seventy",
      "eighty",
      "ninety",
      "hundred",
      "thousand",
      "million",
      "billion",
      "dozen",
      "twice",
      "double",
      "doubled",
      "triple",
      "tripled",
      "half",
      "halves",
    ]
      .map((w) => `${w}(?:s|es)?`)
      .concat(["twenties", "thirties", "forties", "fifties", "sixties", "seventies", "eighties", "nineties"])
      .join("|") +
    ")(?![\\p{L}\\d])",
  "giu",
);
const PRONOUNS = /(?<![\p{L}\d])(he|she|him|his|her|hers|himself|herself)(?![\p{L}\d])/iu;
const SAID = /(?<![\p{L}\d])said(?![\p{L}\d])/giu;
const I_WORDS = new Set(["I", "I'm", "I'd", "I'll", "I've"]);

function withoutTags(value: string): string {
  return value.replace(TAG, " ");
}

type FoundNumber = { value: string; text: string };

/** Digit numbers, then spelled two to twelve. `value` has its commas removed. */
function numbersFound(value: string): FoundNumber[] {
  const plain = withoutTags(value);
  const found = [...plain.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)].map((m) => ({ value: m[0].replace(/,/g, ""), text: m[0] }));
  for (const m of plain.matchAll(/(?<![\p{L}\d])(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?![\p{L}\d])/giu)) {
    found.push({ value: SMALL_NUMBERS[m[1].toLowerCase()], text: m[1] });
  }
  return found;
}

function numbersIn(value: string): string[] {
  return numbersFound(value).map((n) => n.value);
}

/** The first way the facts write a number, for a reason a model can act on. */
function factText(facts: string, value: string): string {
  return numbersFound(facts).find((n) => n.value === value)?.text ?? value;
}

function tagsIn(value: string): string[] {
  return value.match(TAG) ?? [];
}

/** Words as they appear, with a trailing 's taken off. Tags are left out. */
function wordsOf(value: string): string[] {
  return (withoutTags(value).match(/[\p{L}\d]+(?:['-][\p{L}\d]+)*/gu) ?? []).map(baseWord);
}

function baseWord(word: string): string {
  return word.endsWith("'s") ? word.slice(0, -2) : word;
}

function capitalized(word: string): boolean {
  return /^\p{Lu}/u.test(word);
}

/** Splits a paragraph into sentences at a period, question or exclamation mark followed by space. */
function sentencesOf(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.?!]"?)\s+/)
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

type Token = { word: string; start: boolean; tag: boolean };

/**
 * The tokens of one sentence. A token is the first of its sentence when it
 * opens the sentence or opens a quotation, which starts a sentence of its own.
 */
function tokensOf(sentence: string): Token[] {
  const tokens: Token[] = [];
  let start = true;
  for (const m of sentence.matchAll(/\[D\d+\]|"|[\p{L}\d]+(?:['-][\p{L}\d]+)*/gu)) {
    if (m[0] === '"') {
      // An opening quotation mark starts a sentence; a closing one does not.
      const before = sentence.slice(0, m.index);
      if ((before.match(/"/g) ?? []).length % 2 === 0) start = true;
      continue;
    }
    tokens.push({ word: m[0], start, tag: m[0].startsWith("[") });
    start = false;
  }
  return tokens;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function phrasePattern(phrase: string, flags: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\d])${escapeRegExp(phrase)}(?![\\p{L}\\d])`, flags);
}

/** Checks a written piece against its sheet. Every failing check adds a reason. */
export function checkWriterPiece(sheet: WriterSheet, rawParagraphs: string[], options: WriterCheckOptions): WriterCheckResult {
  const writers = options.writers ?? PAPER_WRITERS;
  const { piece, writer } = pieceFor(writers, sheet);
  const reasons: string[] = [];
  const add = (reason: string) => {
    if (!reasons.includes(reason)) reasons.push(reason);
  };

  const paragraphs = rawParagraphs.map((p) => straightQuotes(p).trim()).filter((p) => p !== "");
  const whole = paragraphs.join("\n\n");
  const sentences = paragraphs.flatMap(sentencesOf);
  const facts = [...sheet.must, ...sheet.may].join("\n");
  const sources = sheet.quotes ? writers.sources : [];

  // 1. Shape.
  const [low, high] = options.paragraphs ?? piece.paragraphs;
  if (paragraphs.length < low || paragraphs.length > high) {
    add(
      low === high
        ? `The piece must be ${low} paragraph${low === 1 ? "" : "s"}, and it has ${paragraphs.length}.`
        : `The piece must be ${low} to ${high} paragraphs, and it has ${paragraphs.length}.`,
    );
  }
  paragraphs.forEach((p, i) => {
    if (p.length > 480) add(`Paragraph ${i + 1} is too long. Keep each paragraph under 480 characters.`);
  });
  if (paragraphs.reduce((sum, p) => sum + p.length, 0) > 1200) add("The piece is too long. Keep it under 1,200 characters.");
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter((w) => w !== "");
    if (words.length > 40) add(`This sentence is over 40 words: ${sentence}`);
    if (/^"?\d/.test(sentence)) add(`This sentence starts with a number: ${sentence}`);
  }

  // 2. Characters. Double quotation marks are judged by check 9.
  const plain = whole.replace(TAG, " ").replace(/\n/g, " ");
  const named: Record<string, string> = {
    "?": "question marks",
    "!": "exclamation marks",
    ";": "semicolons",
    "(": "parentheses",
    ")": "parentheses",
    "%": "the percent sign. Write percent as a word",
    "[": "square brackets",
    "]": "square brackets",
  };
  for (const m of plain.matchAll(/[^\p{L}\d .,:'"-]/gu)) {
    const ch = m[0];
    if (named[ch]) add(`Do not use ${named[ch]}.`);
    else if (/\p{Pd}/u.test(ch)) add("Do not use dashes.");
    else add(`Do not use the symbol ${ch}.`);
  }
  for (const m of plain.matchAll(/-/g)) {
    const at = m.index ?? 0;
    const before = plain[at - 1] ?? "";
    const after = plain[at + 1] ?? "";
    if (!/[\p{L}\d]/u.test(before) || !/[\p{L}\d]/u.test(after)) add("Do not use dashes. A hyphen may only join two words.");
  }

  // 3. Driver tags.
  for (const tag of tagsIn(whole)) {
    if (!sheet.tags.includes(tag)) add(`The driver tag ${tag} is not in the facts. Use only the tags given.`);
  }

  // 4. Numbers.
  const allowedNumbers = new Set([
    ...numbersIn(facts),
    ...numbersIn(sheet.period),
    ...writer.numbers,
    ...sources.flatMap((s) => s.numbers ?? []),
  ]);
  const pieceNumbers = numbersIn(whole);
  for (const n of numbersFound(whole)) {
    if (!allowedNumbers.has(n.value)) add(`The number ${n.text} is not in the facts.`);
  }
  for (const m of whole.matchAll(NUMBER_WORDS_REFUSED)) {
    add(`Do not write "${m[1].toLowerCase()}". Use only the numbers in the facts, written as they are given.`);
  }

  // 5. Names of things.
  const allowedWords = new Set([
    ...wordsOf(facts),
    ...wordsOf(sheet.period),
    ...writer.words.map(baseWord),
    ...wordsOf(writers.paper),
    ...sources.flatMap((s) => s.words.map(baseWord)),
  ]);
  const nameAllowed = (word: string) => I_WORDS.has(word) || allowedWords.has(baseWord(word));
  // A catalog word the instructions and facts also use in lower case is an
  // ordinary word, so it may open a sentence (director, 2026-12-11).
  const ordinaryWords = new Set(writerMessages(sheet, undefined, writers)
    .flatMap((message) => wordsOf(message.content)).filter((word) => !capitalized(word)));
  for (const sentence of sentences) {
    const tokens = tokensOf(sentence);
    tokens.forEach((token, i) => {
      if (token.tag || !capitalized(token.word)) return;
      if (!token.start) {
        if (!nameAllowed(token.word)) add(`The name ${baseWord(token.word)} is not in the facts.`);
        return;
      }
      const next = tokens[i + 1];
      if (next && !next.tag && !next.start && capitalized(next.word)) {
        if (!nameAllowed(token.word)) add(`The name ${baseWord(token.word)} is not in the facts.`);
      } else if (options.catalogWords.has(baseWord(token.word)) && !nameAllowed(token.word)
        && !ordinaryWords.has(baseWord(token.word).toLowerCase())) {
        add(`The name ${baseWord(token.word)} is not in the facts.`);
      }
    });
  }

  // 6. Required facts.
  const pieceNumberSet = new Set(pieceNumbers);
  const pieceTags = new Set(tagsIn(whole));
  if (sheet.must.length > 0) {
    const must = sheet.must.join("\n");
    for (const n of new Set(numbersIn(must))) {
      if (!pieceNumberSet.has(n)) add(`The piece leaves out the number ${factText(must, n)}, from a fact you must include.`);
    }
    for (const tag of new Set(tagsIn(must))) {
      if (!pieceTags.has(tag)) add(`The piece leaves out the driver ${tag}, from a fact you must include.`);
    }
  } else {
    const mayNumbers = new Set(numbersIn(sheet.may.join("\n")));
    const used = [...pieceNumberSet].filter((n) => mayNumbers.has(n));
    if (used.length < 2) add("Use at least two numbers from the facts.");
  }

  // 7. Pronouns.
  for (const sentence of sentences) {
    if (tagsIn(sentence).length > 0 && PRONOUNS.test(sentence)) {
      add(`A driver is they, never he or she. Fix this sentence: ${sentence}`);
    }
  }

  // 8. Banned phrases.
  for (const phrase of writers.banned) {
    if (phrasePattern(phrase, "iu").test(whole)) add(`Do not write "${phrase}".`);
  }

  // 9. Quotes.
  const quoteMarks = (whole.match(/"/g) ?? []).length;
  const saidCount = (whole.match(SAID) ?? []).length;
  if (!sheet.quotes) {
    if (quoteMarks > 0) add("Do not quote anyone, and use no quotation marks.");
    if (saidCount > 0) add('Do not write "said". Nobody is quoted in this piece.');
  } else {
    const quoted = sentences.filter((s) => s.includes('"'));
    if (quoteMarks === 0) {
      if (saidCount > 0) add('Write "said" only in a sentence that quotes a person from the list.');
    } else if (quoteMarks !== 2 || quoted.length !== 1) {
      add("Quote one person one time: one pair of quotation marks, inside one sentence.");
    } else {
      const sentence = quoted[0];
      const open = sentence.indexOf('"');
      const close = sentence.indexOf('"', open + 1);
      const inside = sentence.slice(open + 1, close);
      const outside = `${sentence.slice(0, open)} ${sentence.slice(close + 1)}`;
      const insideWords = inside.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
      if (insideWords.length > 25) add("A quote may hold at most 25 words.");
      const saidOutside = (outside.match(SAID) ?? []).length;
      if (saidOutside === 0) add('The sentence with the quote must say who said it, with the word "said".');
      if (saidCount !== saidOutside || saidOutside > 1) add('Write "said" only once, in the sentence with the quote.');
      // "Della's Blue Plate Diner" in June's role names a place, not a speaker.
      const namedSources = writers.sources.filter((s) =>
        new RegExp(`(?<![\\p{L}\\d])${escapeRegExp(s.name)}(?![\\p{L}\\d])(?!'s(?![\\p{L}\\d]))`, "u").test(outside),
      );
      if (namedSources.length !== 1) {
        add("The sentence with the quote must name exactly one person from the list of people you may quote.");
      }
      if (tagsIn(sentence).length > 0) add("A driver never speaks. Take the driver tag out of the sentence with the quote.");
    }
  }

  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}
