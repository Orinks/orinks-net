import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { pluralForms, placeholdersOf, tagsOf } from "@/lib/i18n/format";
import { TRANSLATED_LOCALES, langTag } from "@/lib/i18n/locales";
import { english, translations, type Namespace } from "@/messages";

// The translation check. It fails when a language falls out of step with
// the English in messages/en/: a missing or extra line, a line translated
// from English that has since changed, a translation that lost a
// placeholder or a tag, an empty line, or a missing plural form.

const root = join(process.cwd(), "messages");
const namespaces = Object.keys(english) as Namespace[];

function pluralBase(key: string) {
  const at = key.indexOf("#");
  return at === -1 ? null : key.slice(0, at);
}

/** The keys a language must have: English's, with plural forms its own. */
function expectedKeys(lang: string, source: Record<string, string>) {
  const keys = new Map<string, string>();
  for (const [key, en] of Object.entries(source)) {
    const base = pluralBase(key);
    if (base === null) keys.set(key, en);
  }
  const bases = new Set(Object.keys(source).map(pluralBase).filter((base): base is string => base !== null));
  for (const base of bases) {
    for (const form of pluralForms(lang)) {
      keys.set(`${base}#${form}`, source[`${base}#${form}`] ?? source[`${base}#other`]);
    }
  }
  return keys;
}

describe("message files", () => {
  test("every file on disk is in messages/index.ts, and every language has every namespace", () => {
    const onDisk = readdirSync(join(root, "en")).filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -5));
    expect(onDisk.sort()).toEqual([...namespaces].sort());
    for (const locale of TRANSLATED_LOCALES) {
      for (const namespace of namespaces) {
        expect(existsSync(join(root, locale, `${namespace}.json`)), `${locale}/${namespace}.json`).toBe(true);
      }
    }
    const folders = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
    expect(folders.sort()).toEqual(["en", ...TRANSLATED_LOCALES].sort());
  });

  test("English plural keys have every English form", () => {
    for (const namespace of namespaces) {
      const keys = expectedKeys("en", english[namespace]);
      for (const key of keys.keys()) {
        expect(english[namespace], `en/${namespace}: ${key}`).toHaveProperty([key]);
      }
    }
  });
});

describe.each(TRANSLATED_LOCALES)("%s", (locale) => {
  const lang = langTag(locale);

  test.each(namespaces)("%s.json matches the English", (namespace) => {
    const expected = expectedKeys(lang, english[namespace]);
    const lines = translations[locale][namespace];
    const problems: string[] = [];

    for (const [key, en] of expected) {
      const line = lines[key];
      if (!line) {
        problems.push(`missing: ${key}`);
        continue;
      }
      if (line.en !== en) problems.push(`stale (the English changed): ${key}`);
      if (!line.t.trim()) {
        problems.push(`empty: ${key}`);
        continue;
      }
      if (placeholdersOf(line.t).join() !== placeholdersOf(en).join()) {
        problems.push(`placeholders differ: ${key}: ${placeholdersOf(line.t)} vs ${placeholdersOf(en)}`);
      }
      if (tagsOf(line.t).sort().join() !== tagsOf(en).sort().join()) {
        problems.push(`tags differ: ${key}: ${tagsOf(line.t)} vs ${tagsOf(en)}`);
      }
      if (/<(?!\/?[A-Za-z][A-Za-z0-9]*>)/.test(line.t.replace(/<\/?[A-Za-z][A-Za-z0-9]*>/g, ""))) {
        problems.push(`stray "<": ${key}`);
      }
    }
    for (const key of Object.keys(lines)) {
      if (!expected.has(key)) problems.push(`not in English: ${key}`);
    }

    expect(problems, `${locale}/${namespace}.json`).toEqual([]);
  });
});
