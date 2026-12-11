#!/usr/bin/env node
// Brings every language's message files in line with the English ones in
// messages/en/. A key English gained is added with an empty translation; a
// key English lost is removed. Translations whose English changed are kept
// as they are, so `npm test` (lib/i18n/translations.test.ts) lists them as
// stale until someone updates them.
//
//   node scripts/i18n-sync.mjs           write the changes
//   node scripts/i18n-sync.mjs --check   only report; exit 1 if anything differs
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../messages/", import.meta.url).pathname;
const check = process.argv.includes("--check");
const locales = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== "en")
  .map((entry) => entry.name);
const namespaces = readdirSync(join(root, "en")).filter((name) => name.endsWith(".json"));

let changed = 0;
for (const locale of locales) {
  for (const file of namespaces) {
    const english = JSON.parse(readFileSync(join(root, "en", file), "utf8"));
    const path = join(root, locale, file);
    const before = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
    const after = {};
    for (const [key, en] of Object.entries(english)) {
      after[key] = before[key] ?? { en, t: "" };
      if (!before[key]) console.log(`${locale}/${file}: added ${key}`);
    }
    for (const key of Object.keys(before)) {
      if (!(key in english)) console.log(`${locale}/${file}: removed ${key}`);
    }
    const text = `${JSON.stringify(after, null, 2)}\n`;
    if (!existsSync(path) || readFileSync(path, "utf8") !== text) {
      changed += 1;
      if (!check) {
        mkdirSync(join(root, locale), { recursive: true });
        writeFileSync(path, text);
      }
    }
  }
}
if (check && changed) {
  console.error(`${changed} language files are out of step with messages/en/. Run node scripts/i18n-sync.mjs.`);
  process.exit(1);
}
