#!/usr/bin/env node
// Writes the Freight Fate game words the driver pages show (achievement
// names and descriptions, achievement groups, career titles, cargo, tractors,
// fleet tiers, endorsements) as the message namespace `ff-game-words`.
//
// The English comes from the two profile exports in data/. Each translation
// comes from the game's own lang/<code>.po where the English matches a msgid
// exactly. A word the game has not translated keeps the translation already
// in the site's file, written by hand from the game's glossary; a new one is
// left empty, so `npm test` fails until someone writes it.
//
//   node scripts/ff-game-words.mjs /path/to/freight-fate/lang
//   node scripts/ff-game-words.mjs /path/to/freight-fate/lang --check
//
// Run it by hand after either export changes. Use the game's branch that
// matches the newer export (feat/career-2.0 while 2.0 is unreleased).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const repo = new URL("..", import.meta.url).pathname;
const langDir = process.argv[2];
const check = process.argv.includes("--check");
if (!langDir || !existsSync(langDir)) {
  console.error("Usage: node scripts/ff-game-words.mjs <freight-fate lang folder> [--check]");
  process.exit(2);
}

const LOCALES = {
  es: "es", fr: "fr", de: "de", "pt-br": "pt_BR", it: "it", ru: "ru",
  pl: "pl", "zh-cn": "zh_CN", ja: "ja", tr: "tr", vi: "vi",
};

// Cargo the game names by where it is going rather than by its key
// (Job::spoken_cargo_label): these reach the drivers board too.
const EXTRA_CARGO = { chilled_food: "chilled food", chilled_goods: "chilled goods" };

function slug(text) {
  return text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function englishWords() {
  const exports = ["freight-fate-profile-invariants.json", "freight-fate-profile-invariants-career-2.json"]
    .map((name) => JSON.parse(readFileSync(join(repo, "data", name), "utf8")));
  const words = {};
  const add = (key, text) => {
    if (typeof text !== "string" || !text.trim()) return;
    // The stable export is read first and wins, as in lib/freight-fate-invariants.ts.
    if (!(key in words)) words[key] = text;
  };
  for (const data of exports) {
    for (const id of data.achievementIds) {
      add(`achievement.${id}`, data.achievementLabels[id]);
      add(`achievement.${id}.description`, data.achievementDetails[id]?.description);
    }
    for (const category of data.achievementCategories) add(`category.${category.key}`, category.title);
    for (const title of [...data.careerTitles, ...data.companyCareerTitles]) add(`title.${slug(title)}`, title);
    for (const [key, label] of Object.entries(data.cargoLabels)) add(`cargo.${key}`, label);
    for (const [key, label] of Object.entries(data.truckLabels)) add(`truck.${key}`, label);
    for (const tier of data.fleetTiers) add(`fleet.${slug(tier.label)}`, tier.label);
    for (const [key, def] of Object.entries(data.endorsements)) add(`endorsement.${key}`, def.label);
  }
  for (const [key, label] of Object.entries(EXTRA_CARGO)) add(`cargo.${key}`, label);
  return Object.fromEntries(Object.entries(words).sort(([a], [b]) => a.localeCompare(b)));
}

/** msgid to msgstr, from one .po file. Plural entries are skipped. */
function readPo(path) {
  const out = new Map();
  let entry = {};
  let field = null;
  const escapes = { n: "\n", t: "\t", '"': '"', "\\": "\\" };
  const unquote = (text) => text.slice(1, -1).replace(/\\(.)/g, (whole, next) => escapes[next] ?? whole);
  const flush = () => {
    if (entry.msgid && entry.msgstr && entry.msgid_plural === undefined && !entry.fuzzy) {
      // A context-free entry wins over one with a context.
      if (!out.has(entry.msgid) || entry.msgctxt === undefined) out.set(entry.msgid, entry.msgstr);
    }
    entry = {};
    field = null;
  };
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("#,") && line.includes("fuzzy")) { entry.fuzzy = true; continue; }
    if (line.startsWith("#")) continue;
    const match = /^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+(".*")$/.exec(line);
    if (match) {
      if (match[1] === "msgctxt" && (entry.msgid !== undefined)) flush();
      field = match[1];
      entry[field] = unquote(match[2]);
    } else if (line.startsWith('"') && field) {
      entry[field] += unquote(line);
    }
  }
  flush();
  return out;
}

const english = englishWords();
const write = (path, value) => {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  const same = existsSync(path) && readFileSync(path, "utf8") === text;
  if (!same && !check) writeFileSync(path, text);
  return same ? 0 : 1;
};

let changed = write(join(repo, "messages", "en", "ff-game-words.json"), english);
const missing = {};
for (const [locale, po] of Object.entries(LOCALES)) {
  const game = readPo(join(langDir, `${po}.po`));
  const path = join(repo, "messages", locale, "ff-game-words.json");
  const before = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const after = {};
  for (const [key, en] of Object.entries(english)) {
    const fromGame = game.get(en);
    const kept = before[key]?.en === en ? before[key].t : "";
    after[key] = { en, t: fromGame ?? kept };
    if (!fromGame) (missing[locale] ??= []).push(key);
  }
  changed += write(path, after);
}

for (const [locale, keys] of Object.entries(missing)) {
  console.log(`${locale}: ${keys.length} words not in the game's translation: ${keys.join(", ")}`);
}
if (check && changed) {
  console.error(`${changed} game-word files differ. Run node scripts/ff-game-words.mjs <lang folder>.`);
  process.exit(1);
}
