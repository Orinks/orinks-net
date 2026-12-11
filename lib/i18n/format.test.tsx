import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { formatMessage, formatRich, placeholdersOf, pluralForms, pluralKey, tagsOf } from "@/lib/i18n/format";
import { localeHref, languageAlternates, matchesPagePattern, stripLocale } from "@/lib/i18n/pages";

describe("formatMessage", () => {
  test("fills placeholders and formats numbers in the page's language", () => {
    expect(formatMessage("Total downloads: {count}", { count: 12345 }, "en")).toBe("Total downloads: 12,345");
    expect(formatMessage("Descargas: {count}", { count: 12345 }, "de")).toBe("Descargas: 12.345");
    expect(formatMessage("Hello {name}, {missing}", { name: "Ana" }, "en")).toBe("Hello Ana, {missing}");
  });

  test("lists placeholders and tags for the translation check", () => {
    expect(placeholdersOf("{b} and {a} and {b}")).toEqual(["a", "b", "b"]);
    expect(tagsOf("Read the <manual>player manual</manual> or <a>this</a>.")).toEqual(["manual", "a"]);
  });
});

describe("formatRich", () => {
  test("maps each tag to its renderer, around plain text", () => {
    const markup = renderToStaticMarkup(
      <p>
        {formatRich(
          "Visit the <about>about page</about> for {what}.",
          { about: (chunks) => <a href="/about">{chunks}</a> },
          { what: "links" },
          "en",
        )}
      </p>,
    );
    expect(markup).toBe('<p>Visit the <a href="/about">about page</a> for links.</p>');
  });
});

describe("plurals", () => {
  test("picks the language's own form", () => {
    expect(pluralKey("drivers", 1, "en")).toBe("drivers#one");
    expect(pluralKey("drivers", 3, "ru")).toBe("drivers#few");
    expect(pluralKey("drivers", 5, "pl")).toBe("drivers#many");
    expect(pluralKey("drivers", 5, "ja")).toBe("drivers#other");
    expect(pluralForms("ja")).toEqual(["other"]);
    expect(pluralForms("ru")).toEqual(["few", "many", "one", "other"]);
  });
});

describe("addresses", () => {
  test("a translated page gets its prefix; an English-only page keeps its address", () => {
    expect(localeHref("es", "/freight-fate")).toEqual({ href: "/es/freight-fate", english: false });
    expect(localeHref("es", "/")).toEqual({ href: "/es", english: false });
    expect(localeHref("pt-br", "/freight-fate/downloads#soundtrack")).toEqual({
      href: "/pt-br/freight-fate/downloads#soundtrack",
      english: false,
    });
    // Admin pages stay English.
    expect(localeHref("es", "/freight-fate/review-stations")).toEqual({ href: "/freight-fate/review-stations", english: true });
    expect(localeHref("es", "https://github.com/Orinks")).toEqual({ href: "https://github.com/Orinks", english: false });
    expect(localeHref("en", "/about")).toEqual({ href: "/about", english: false });
  });

  test("a bracketed segment matches any one segment", () => {
    expect(matchesPagePattern("/freight-fate/drivers/[driverId]", "/freight-fate/drivers/abc123")).toBe(true);
    expect(matchesPagePattern("/freight-fate/drivers/[driverId]", "/freight-fate/drivers/")).toBe(false);
    expect(matchesPagePattern("/freight-fate/drivers/[driverId]", "/freight-fate/drivers/abc/places")).toBe(false);
    expect(matchesPagePattern("/freight-fate/drivers/[driverId]/places", "/freight-fate/drivers/abc/places")).toBe(true);
    expect(matchesPagePattern("/freight-fate", "/freight-fate")).toBe(true);
  });

  test("splits a request path into its language and English address", () => {
    expect(stripLocale("/zh-cn/freight-fate")).toEqual({ locale: "zh-cn", path: "/freight-fate" });
    expect(stripLocale("/ja")).toEqual({ locale: "ja", path: "/" });
    expect(stripLocale("/freight-fate")).toEqual({ locale: "en", path: "/freight-fate" });
    expect(stripLocale("/xx/freight-fate")).toEqual({ locale: "en", path: "/xx/freight-fate" });
  });

  test("alternates list all twelve versions, English as the default", () => {
    const { languages } = languageAlternates("/freight-fate");
    expect(Object.keys(languages)).toHaveLength(13);
    expect(languages["pt-BR"]).toBe("/pt-br/freight-fate");
    expect(languages["x-default"]).toBe("/freight-fate");
    expect(languages.en).toBe("/freight-fate");
  });
});
