#!/usr/bin/env node
// Writes the `carrier-words` namespace: the game's own words that the carrier
// pages show (carrier descriptions, dispatch, freight, fleet tiers and
// credential names), all read from the game's export in data/.
//
//   node scripts/i18n-carrier-words.mjs /path/to/freight-fate
//
// The English file is rebuilt from the export. Each language takes the game's
// translation from lang/<po>.po in the given freight-fate checkout (branch
// feat/career-2.0) where the English matches exactly. A line the game has
// not translated keeps the hand translation already in the file, as long as
// its English has not changed; the rest are listed so they can be written.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const gameRepo = process.argv[2];
if (!gameRepo || !existsSync(path.join(gameRepo, "lang"))) {
  console.error("usage: node scripts/i18n-carrier-words.mjs /path/to/freight-fate");
  process.exit(2);
}

// Same pairs as lib/i18n/locales.ts.
const LOCALES = {
  es: "es", fr: "fr", de: "de", "pt-br": "pt_BR", it: "it", ru: "ru",
  pl: "pl", "zh-cn": "zh_CN", ja: "ja", tr: "tr", vi: "vi",
};

const invariants = JSON.parse(readFileSync(path.join(root, "data/freight-fate-profile-invariants.json"), "utf8"));

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The English of every game word the carrier pages show, by key. */
function englishWords() {
  const words = {};
  for (const [key, carrier] of Object.entries(invariants.carriers)) {
    words[`carrier.${key}.description`] = carrier.description;
    words[`carrier.${key}.dispatch`] = carrier.dispatch;
    for (const freight of carrier.favoredFreight) words[`freight.${slug(freight)}`] = freight;
  }
  for (const tier of invariants.fleetTiers) words[`fleet.${tier.minLevel}`] = tier.label;
  for (const [key, row] of Object.entries(invariants.endorsements)) {
    // The credential's full name, the way the game says it on its own:
    // "refrigerated certificate", "manual transmission training", "TWIC port card".
    words[`credential.${key}`] = row.tier === "specialist" ? row.label : `${row.label} ${row.tier}`;
  }
  return Object.fromEntries(Object.entries(words).sort(([a], [b]) => a.localeCompare(b)));
}

/** msgid to msgstr for every live, translated entry of a .po file. */
function readPo(file) {
  const out = new Map();
  const unquote = (line) => JSON.parse(line.slice(line.indexOf('"')));
  let entry = null;
  let field = null;
  const finish = () => {
    if (entry && entry.msgid && entry.msgstr && !entry.fuzzy && entry.msgctxt === undefined && entry.msgstr !== entry.msgid) {
      out.set(entry.msgid, entry.msgstr);
    }
  };
  for (const raw of readFileSync(file, "utf8").split("\n")) {
    const line = raw.trimEnd();
    if (line.startsWith("#~")) continue;
    if (line === "") {
      finish();
      entry = null;
      field = null;
      continue;
    }
    entry ??= {};
    if (line.startsWith("#,") && line.includes("fuzzy")) entry.fuzzy = true;
    else if (line.startsWith("#")) continue;
    else if (/^msg(ctxt|id|str) /.test(line)) {
      field = line.slice(0, line.indexOf(" "));
      entry[field] = unquote(line);
    } else if (line.startsWith('"') && field) entry[field] += unquote(line);
  }
  finish();
  return out;
}

// A dispatch line the game says as a list ("more same-region lanes, more
// longer lanes") is translated piece by piece in the game, so it is put back
// together the same way, with the language's own list comma.
const LIST_COMMA = { "zh-cn": "，", ja: "、" };
function joinedFromGame(game, en, locale) {
  const pieces = en.split(", ");
  if (pieces.length < 2) return undefined;
  const translated = pieces.map((piece) => game.get(piece));
  return translated.every(Boolean) ? translated.join(LIST_COMMA[locale] ?? ", ") : undefined;
}

const english = englishWords();
writeFileSync(path.join(root, "messages/en/carrier-words.json"), `${JSON.stringify(english, null, 2)}\n`);

let missing = 0;
for (const [locale, po] of Object.entries(LOCALES)) {
  const game = readPo(path.join(gameRepo, "lang", `${po}.po`));
  const file = path.join(root, "messages", locale, "carrier-words.json");
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const next = {};
  for (const [key, en] of Object.entries(english)) {
    const fromGame = game.get(en) ?? joinedFromGame(game, en, locale);
    const kept = previous[key]?.en === en ? previous[key].t : "";
    next[key] = { en, t: fromGame ?? kept };
    if (!next[key].t) {
      missing += 1;
      console.log(`${locale}\t${key}\t${en}`);
    }
  }
  writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
}
console.log(missing ? `${missing} lines need a hand translation.` : "Every line has a translation.");
