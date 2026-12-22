// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { choiceFrom } from "@/lib/wickets-leaderboards/choice";
import type { WicketsBoardSource } from "@/lib/wickets-leaderboards";

const live = vi.hoisted(() => ({ source: null as WicketsBoardSource | null, asked: [] as string[] }));
vi.mock("@/lib/wickets-leaderboards/live", () => ({ liveBoards: () => live.source }));
import WicketsLeaderboardsPage, { metadata } from "./page";
import WicketsGameLeaderboardsPage from "./[game]/page";
import type { PickerGame } from "./board-picker";
import { visibleGames } from "./tester-boards";

/** What notFound() and redirect() throw, so a test can tell them apart. */
const NOT_FOUND = expect.objectContaining({ digest: expect.stringContaining("404") });
const REDIRECT = (to: string) => expect.objectContaining({ digest: expect.stringContaining(to) });

async function page(search: Record<string, string | string[]> = {}) {
  render(await WicketsLeaderboardsPage({ searchParams: Promise.resolve(search) }));
}

function pressed(group: string) {
  return within(screen.getByRole("group", { name: group }))
    .getAllByRole("button")
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Friday, November 13, 2026, 15:30 UTC.
  vi.setSystemTime(Date.UTC(2026, 10, 13, 15, 30));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  live.source = null;
  live.asked = [];
  vi.unstubAllEnvs();
  window.history.replaceState(null, "", "/");
});

describe("on the live site", () => {
  beforeEach(() => vi.stubEnv("VERCEL_ENV", "production"));

  test("with no backend, the page says the boards are unavailable", async () => {
    await page();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Wicket's Leaderboards");
    expect(document.body.textContent).toContain("The leaderboards are unavailable right now. Try again later.");
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  test("reads only the board shown, then the others from the service as they are chosen", async () => {
    live.source = {
      async board(game, period, pace) {
        live.asked.push(`${game}-${period}-${pace}`);
        return {
          key: "2026-11-13",
          endsAt: Date.UTC(2026, 10, 14),
          entries: [{ rank: 1, name: "Copper Fox 12", score: 640 }],
          of: 1,
        };
      },
    };
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        fetched.push(url);
        return new Response(
          JSON.stringify({
            key: "2026-W46",
            current: true,
            entries: [
              { rank: 1, name: "TinLantern", score: 900 },
              { rank: 2, name: "Quiet Wren 4", score: 410 },
            ],
            of: 2,
            you: null,
          }),
        );
      }),
    );
    await page({ game: "belfry" });
    expect(live.asked).toEqual(["belfry-daily-main"]);
    expect(document.body.textContent).not.toContain("Sample scores.");
    expect(document.body.textContent).toContain("1 player. Ends Saturday, November 14, 00:00 UTC.");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "This week" }));
    expect(document.body.textContent).toContain("Reading the scores…");
    expect(await screen.findByRole("table", { name: "Belfry, this week" })).toBeInTheDocument();
    expect(fetched).toEqual(["/api/games/wickets/belfry-weekly/top"]);
    expect(document.body.textContent).toContain("2 players. Ends Monday, November 16, 00:00 UTC.");
    // A past board is read by its key.
    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(await screen.findByRole("table", { name: "Belfry, last week" })).toBeInTheDocument();
    expect(fetched).toEqual(["/api/games/wickets/belfry-weekly/top", "/api/games/wickets/belfry-weekly/top/2026-W45"]);
    expect(document.body.textContent).toContain("2 players. Ended Monday, November 9, 00:00 UTC.");
  });

  test("the overview reads every game's main board and ranks players by place", async () => {
    const scores: Record<string, { name: string; score: number }[]> = {
      safecracker: [
        { name: "Copper Fox 12", score: 12000 },
        { name: "TinLantern", score: 9000 },
      ],
      belfry: [{ name: "TinLantern", score: 300 }],
    };
    live.source = {
      async board(game, period, pace) {
        live.asked.push(`${game}-${period}-${pace}`);
        const entries = (scores[game] ?? []).map((e, i) => ({ rank: i + 1, ...e }));
        return { key: "2026-11-13", endsAt: Date.UTC(2026, 10, 14), entries, of: entries.length };
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    await page();
    expect(live.asked).toEqual([
      "basket-run-daily-main",
      "belfry-daily-main",
      "birdsong-trail-daily-main",
      "clover-jig-daily-main",
      "cold-snap-daily-main",
      "cupids-quiver-daily-main",
      "dead-mans-hand-daily-main",
      "dragon-dance-daily-main",
      "dustfall-daily-main",
      "firefly-meadow-daily-main",
      "fireside-patience-daily-main",
      "freewheel-daily-main",
      "harvest-feast-daily-main",
      "lamplighter-daily-main",
      "lantern-lake-daily-main",
      "larkfield-daily-main",
      "liberty-lights-daily-main",
      "little-rapids-daily-main",
      "mantel-clocks-daily-main",
      "neon-rail-daily-main",
      "haunted-hallways-daily-main",
      "order-up-daily-main",
      "pantry-mouse-daily-main",
      "pebbles-daily-main",
      "midnight-lanes-daily-main",
      "riverboat-dice-daily-main",
      "rooftop-garden-daily-main",
      "safecracker-daily-main",
      "signal-box-daily-main",
      "slow-kettle-daily-main",
      "soft-landing-daily-main",
      "sonar-dive-daily-main",
      "stargazer-daily-main",
      "the-echo-daily-main",
      "tide-pools-daily-main",
      "tightrope-daily-main",
      "winter-wonderland-daily-main",
    ]);
    const rows = within(screen.getByRole("table", { name: "All games, today" })).getAllByRole("row").slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      "1TinLantern191st in Belfry, 2nd in Safecracker",
      "2Copper Fox 12101st in Safecracker",
    ]);
    expect(document.body.textContent).toContain("2 players. Ends Saturday, November 14, 00:00 UTC.");
  });

  test("leaves out a holiday special out of season, and lists it in season", async () => {
    live.source = {
      async board(game, period, pace) {
        live.asked.push(`${game}-${period}-${pace}`);
        return { key: "k", endsAt: Date.UTC(2026, 11, 20), entries: [], of: 0 };
      },
    };
    // Saturday, December 19, 2026: Christmas is on, Halloween is not.
    vi.setSystemTime(Date.UTC(2026, 11, 19, 0, 12));
    await page();
    const games = () => within(screen.getByRole("combobox", { name: "Game" })).getAllByRole("option").map((o) => o.textContent);
    expect(games()).toContain("Grandma's Grudge");
    expect(games()).not.toContain("Graveyard Shuffle");
    expect(live.asked).not.toContain("graveyard-shuffle-daily-main");
    cleanup();
    // Saturday, October 24, 2026: Halloween is on, Christmas is not.
    vi.setSystemTime(Date.UTC(2026, 9, 24, 12));
    await page();
    expect(games()).toContain("Graveyard Shuffle");
    expect(games()).not.toContain("Grandma's Grudge");
  });

  test("a board the service does not know shows no scores, not an error", async () => {
    live.source = {
      async board() {
        return { key: "k", endsAt: Date.UTC(2026, 10, 14), entries: [], of: 0 };
      },
    };
    // Every other board is there; one answers "not found".
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/belfry-weekly/")
          ? new Response('{"error":"not-found"}', { status: 404 })
          : new Response(JSON.stringify({ key: "2026-W46", entries: [], of: 0 }), { status: 200 }),
      ),
    );
    await page();
    fireEvent.click(screen.getByRole("button", { name: "This week" }));
    expect(await screen.findAllByText(/^No scores yet\./)).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("All games, this week");
    expect(document.body.textContent).not.toContain("The scores could not be read.");
  });

  test("a board the service cannot answer says so", async () => {
    live.source = {
      async board() {
        return { key: "k", endsAt: Date.UTC(2026, 10, 14), entries: [], of: 0 };
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    await page({ game: "sonar-dive" });
    expect(document.body.textContent).toContain("No scores yet. Ends Saturday, November 14, 00:00 UTC.");
    fireEvent.click(screen.getByRole("button", { name: "Relaxed" }));
    // On the page, and once in the status line.
    expect(await screen.findAllByText("The scores could not be read. Try again later.")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent("The scores could not be read. Try again later.");
  });
});

describe("on the preview", () => {
  beforeEach(() => vi.stubEnv("VERCEL_ENV", "preview"));

  test("opens on today's overview of all games", async () => {
    await page();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Wicket's Leaderboards"]);
    const select = screen.getByRole("combobox", { name: "Game" });
    expect(select).toHaveValue("all");
    expect(pressed("Board")).toEqual(["Today"]);
    expect(screen.queryByRole("group", { name: "Pace" })).toBeNull();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("All games, today");
    const table = screen.getByRole("table", { name: "All games, today" });
    expect(within(table).getAllByRole("columnheader").map((c) => c.textContent)).toEqual([
      "Rank",
      "Player",
      "Points",
      "Places",
    ]);
    expect(document.body.textContent).toContain("Points for each game's place: 10 for first, down to 1 for tenth.");
    expect(within(table).getAllByRole("row")).toHaveLength(11);
    expect(document.body.textContent).toMatch(/Top 10 of \d+ players\. Ends Saturday, November 14, 00:00 UTC\./);
    const first = within(table).getAllByRole("row")[1];
    expect(within(first).getAllByRole("cell")[0]).toHaveTextContent("1");
    expect(within(first).getAllByRole("cell")[2].textContent).toMatch(/^(1st|2nd|3rd|\d+th) in /);
  });

  test("one page: a game picker, board buttons, and a game's daily board", async () => {
    await page({ game: "safecracker" });
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Wicket's Leaderboards"]);
    const select = screen.getByRole("combobox", { name: "Game" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "All games",
      "Basket Run",
      "Belfry",
      "Birdsong Trail",
      "Clover Jig",
      "Cold Snap",
      "Cupid's Quiver",
      "Dead Man's Hand",
      "Dragon Dance",
      "Dustfall",
      "Firefly Meadow",
      "Fireside Patience",
      "Freewheel",
      "Grandma's Grudge",
      "Graveyard Shuffle",
      "Harvest Feast",
      "Lamplighter",
      "Lantern Lake",
      "Larkfield",
      "Liberty Lights",
      "Little Rapids",
      "Mantel Clocks",
      "Neon Rail: Black Sky Run",
      "Nevermore Manor",
      "Order Up!",
      "Pantry Mouse",
      "Pebbles",
      "Pin Deck",
      "Riverboat Dice",
      "Rooftop Garden",
      "Safecracker",
      "Signal Box",
      "Sleigh Night",
      "Slow Kettle",
      "Snow Duty",
      "Snowfall Skate",
      "Soft Landing",
      "Sonar Dive",
      "Stargazer",
      "The Echo",
      "Tide Pools",
      "Tightrope",
      "Winter Wonderland",
    ]);
    expect(select).toHaveValue("safecracker");
    expect(pressed("Board")).toEqual(["Today"]);
    expect(pressed("Pace")).toEqual(["Normal and Quick"]);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Safecracker, today");
    const table = screen.getByRole("table", { name: "Safecracker, today" });
    expect(within(table).getAllByRole("columnheader").map((c) => c.textContent)).toEqual(["Rank", "Player", "Score"]);
    expect(document.body.textContent).toContain("Top 10 of 39 players. Ends Saturday, November 14, 00:00 UTC.");
    expect(document.body.textContent).not.toMatch(/mock|preview/i);
    expect(metadata.title).toBe("Wicket's Leaderboards");
  });

  test("the address chooses the board, and a form without scripts takes the pressed button's", async () => {
    expect(choiceFrom({ game: "sonar-dive", board: "weekly", pace: "relaxed" })).toEqual({
      game: "sonar-dive",
      period: "weekly",
      ago: 0,
      pace: "relaxed",
    });
    expect(choiceFrom({ game: "belfry", board: ["daily", "monthly"], pace: "relaxed" })).toEqual({
      game: "belfry",
      period: "monthly",
      ago: 0,
      pace: "main",
    });
    expect(choiceFrom({ game: "not-a-game", board: "yearly" })).toEqual({
      game: "all",
      period: "daily",
      ago: 0,
      pace: "main",
    });
    await page({ game: "riverboat-dice", board: "monthly" });
    expect(screen.getByRole("table", { name: "Riverboat Dice, this month" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Pace" })).toBeNull();
  });

  test("games not out yet are listed only for their testers", async () => {
    const games = [
      { id: "belfry", name: "Belfry", tester: false },
      { id: "cold-snap", name: "Cold Snap", tester: true },
    ] as PickerGame[];
    expect(visibleGames(games, false).map((g) => g.id)).toEqual(["belfry"]);
    expect(visibleGames(games, true).map((g) => g.id)).toEqual(["belfry", "cold-snap"]);
    // Asked for by address, a game not listed shows the overview.
    await page({ game: "not-a-game" });
    expect(screen.getByRole("combobox", { name: "Game" })).toHaveValue("all");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("All games, today");
  });

  test("Previous and Next move through a period's boards, back to the first month", async () => {
    // Addresses from before the buttons still open the board before.
    expect(choiceFrom({ game: "belfry", board: "last-week" })).toEqual({ game: "belfry", period: "weekly", ago: 1, pace: "main" });
    // A pressed board button opens that period's open board; a pressed
    // Previous or Next moves; nothing goes back past the first boards.
    expect(choiceFrom({ board: ["daily", "weekly"], ago: "3" }).ago).toBe(0);
    expect(choiceFrom({ board: "daily", ago: ["3", "4"] }).ago).toBe(4);
    expect(choiceFrom({ board: "daily", ago: "40" }).ago).toBe(12);
    expect(choiceFrom({ board: "monthly", ago: "-2" }).ago).toBe(0);

    await page({ game: "belfry" });
    const next = () => screen.getByRole("button", { name: "Next day" });
    expect(next()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, yesterday");
    expect(pressed("Board")).toEqual([]);
    expect(document.body.textContent).toMatch(/Ended \w+day, November 13/);
    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, November 11");
    expect(window.location.search).toBe("?game=belfry&board=daily&ago=2");
    fireEvent.click(next());
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, yesterday");
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, this month");
    // November is the first month with boards.
    expect(screen.getByRole("button", { name: "Previous month" })).toHaveAttribute("aria-disabled", "true");
    expect(document.body.textContent).toMatch(/Ends \w+day, /);
  });

  test("weeks and months further back are named by date", async () => {
    await page({ game: "belfry", board: "weekly", ago: "1" });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, last week");
    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, week of October 26");
  });

  test("a game with no Relaxed board for a period shows no Pace there", async () => {
    expect(choiceFrom({ game: "winter-wonderland", board: "monthly", pace: "relaxed" })).toEqual({
      game: "winter-wonderland",
      period: "monthly",
      ago: 0,
      pace: "main",
    });
    await page({ game: "winter-wonderland", board: "weekly", pace: "relaxed" });
    expect(screen.getByRole("table", { name: "Winter Wonderland, this week, Relaxed pace" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(screen.queryByRole("group", { name: "Pace" })).toBeNull();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Winter Wonderland, this month$/);
  });

  test("the buttons and the picker change the board in place, and the address follows", async () => {
    await page({ game: "safecracker" });
    // Quiet on load; each change says the board's title and who is on it.
    expect(screen.getByRole("status")).toHaveTextContent("");
    fireEvent.click(screen.getByRole("button", { name: "This week" }));
    expect(screen.getByRole("status").textContent).toMatch(/^Safecracker, this week(Top \d+ of \d+ players\.|\d+ players?\.)$/);
    expect(pressed("Board")).toEqual(["This week"]);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Safecracker, this week");
    fireEvent.click(screen.getByRole("button", { name: "Relaxed" }));
    expect(screen.getByRole("table", { name: "Safecracker, this week, Relaxed pace" })).toBeInTheDocument();
    expect(window.location.search).toBe("?game=safecracker&board=weekly&pace=relaxed");
    fireEvent.change(screen.getByRole("combobox", { name: "Game" }), { target: { value: "fireside-patience" } });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Fireside Patience, this week");
    expect(screen.queryByRole("group", { name: "Pace" })).toBeNull();
    expect(window.location.search).toBe("?game=fireside-patience&board=weekly");
    fireEvent.change(screen.getByRole("combobox", { name: "Game" }), { target: { value: "all" } });
    expect(screen.getByRole("table", { name: "All games, this week" })).toBeInTheDocument();
    expect(window.location.search).toBe("?board=weekly");
  });

  test("an empty board says so in one sentence instead of a table", async () => {
    await page({ game: "belfry" });
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Belfry, today");
    expect(screen.queryByRole("table")).toBeNull();
    expect(document.body.textContent).toContain("No scores yet. Ends Saturday, November 14, 00:00 UTC.");
  });

  test("an old game page goes to that game on the one page", async () => {
    await expect(WicketsGameLeaderboardsPage({ params: Promise.resolve({ game: "sonar-dive" }) })).rejects.toThrow(
      REDIRECT("/wickets/leaderboards?game=sonar-dive"),
    );
    await expect(WicketsGameLeaderboardsPage({ params: Promise.resolve({ game: "not-a-game" }) })).rejects.toThrow(
      NOT_FOUND,
    );
  });
});
