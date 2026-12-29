// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import data from "@/data/freight-fate-playlist-songs.json";
import FreightFateSongsPage from "./page";

function renderPage() {
  const parsed = document.implementation.createHTMLDocument();
  parsed.body.innerHTML = renderToStaticMarkup(<FreightFateSongsPage />);
  return parsed;
}

test("the songs table lists every playlist song with row and column headers", () => {
  const page = renderPage();
  expect(Array.from(page.querySelectorAll("h1"), (node) => node.textContent)).toEqual(["Freightfate Trucker Songs"]);
  const table = page.querySelector("table")!;
  expect(Array.from(table.querySelectorAll("thead th"), (cell) => cell.textContent)).toEqual([
    "Song",
    "Artist",
    "In Freight Fate",
  ]);
  const rows = Array.from(table.querySelectorAll("tbody tr"));
  expect(rows).toHaveLength(data.songs.length);
  expect(rows.map((row) => row.querySelector("th[scope=row]")?.textContent)).toEqual(
    data.songs.map((song) => song.song),
  );
});

test("each song names its achievement and any billboard, and hidden achievements stay unnamed", () => {
  const page = renderPage();
  const rowFor = (song: string) =>
    Array.from(page.querySelectorAll("tbody tr")).find(
      (row) => row.querySelector("th[scope=row]")?.textContent === song,
    )!;
  const tie = (song: string) => rowFor(song).querySelectorAll("td")[1]?.textContent;

  expect(tie("Convoy")).toBe("Achievement: Breaker, Breaker");
  expect(tie("Six Days on the Road")).toBe("Achievement: Six Days, Right on Time. Billboard on Interstate 94");

  const hidden = data.songs.filter((song) => song.hidden);
  expect(hidden.length).toBeGreaterThan(0);
  for (const song of hidden) {
    expect(tie(song.song)).toBe("Hidden achievement");
  }
});

test("every song is tied to an achievement, and billboard ties name a road or the billboard", () => {
  for (const song of data.songs) {
    expect(song.achievement.length).toBeGreaterThan(0);
    if (song.billboard !== null) expect(song.billboard).toMatch(/^Billboard( on .+)?$/);
  }
  expect(new Set(data.songs.map((song) => song.achievementId)).size).toBe(data.songs.length);
});
