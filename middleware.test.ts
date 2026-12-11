import { describe, expect, test } from "vitest";
// vinext does not export its matcher; this is the code the Worker runs.
import { matchPattern } from "./node_modules/vinext/dist/server/middleware-matcher.js";
import { compileMiddlewareMatcherPattern } from "./node_modules/vinext/dist/server/middleware-matcher-pattern.js";
import { TRANSLATED_LOCALES } from "@/lib/i18n/locales";
import { config } from "./middleware";

const matches = (path: string) => config.matcher.some((pattern) => matchPattern(path, pattern));

describe("Clerk middleware matcher", () => {
  // vinext runs the middleware on EVERY page when a pattern does not
  // compile, which turns the page cache off site-wide.
  test("every pattern compiles", () => {
    for (const pattern of config.matcher) {
      expect(compileMiddlewareMatcherPattern(pattern).regexp, pattern).toBeTruthy();
    }
  });

  test("the language prefixes are the site's languages", () => {
    for (const pattern of config.matcher.filter((entry) => entry.startsWith("/:lang("))) {
      const prefixes = /^\/:lang\(([^)]*)\)/.exec(pattern)?.[1].split("|");
      expect(prefixes, pattern).toEqual([...TRANSLATED_LOCALES]);
    }
  });

  test("runs on the account pages in every language, and nowhere else", () => {
    for (const path of ["/sign-in", "/es/sign-in", "/ja/sign-in/factor-one", "/pt-br/sign-up", "/zh-cn/forgot-password"]) {
      expect(matches(path), path).toBe(true);
    }
    for (const path of ["/de/activate", "/vi/games/connect", "/tr/freight-fate/online/setup"]) {
      expect(matches(path), path).toBe(true);
    }
    for (const path of ["/", "/es", "/es/freight-fate", "/es/freight-fate/online/privacy", "/es/account/delete", "/xx/sign-in"]) {
      expect(matches(path), path).toBe(false);
    }
  });
});
