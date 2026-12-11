import { describe, expect, test } from "vitest";
import { gamePagePath, localeFromGameLanguage } from "./game-language";

describe("localeFromGameLanguage", () => {
  test("maps each of the game's eleven translation files to its site prefix", () => {
    expect(
      ["es", "fr", "de", "pt_BR", "it", "ru", "pl", "zh_CN", "ja", "tr", "vi"].map(localeFromGameLanguage),
    ).toEqual(["es", "fr", "de", "pt-br", "it", "ru", "pl", "zh-cn", "ja", "tr", "vi"]);
  });

  test("gives English for no code, English, and anything it does not know", () => {
    for (const value of [undefined, null, "", "en", "pt-br", "zh-cn", "PL", "nl", 7, {}]) {
      expect(localeFromGameLanguage(value)).toBe("en");
    }
  });
});

describe("gamePagePath", () => {
  test("prefixes a translated page", () => {
    expect(gamePagePath("pl", "/activate")).toBe("/pl/activate");
    expect(gamePagePath("pt_BR", "/report/ab12")).toBe("/pt-br/report/ab12");
    expect(gamePagePath("zh_CN", "/freight-fate/online/setup")).toBe("/zh-cn/freight-fate/online/setup");
  });

  test("keeps the English address for English, an unknown code, or an English-only page", () => {
    expect(gamePagePath(undefined, "/activate")).toBe("/activate");
    expect(gamePagePath("nl", "/activate")).toBe("/activate");
    expect(gamePagePath("pl", "/games/testers")).toBe("/games/testers");
  });
});
