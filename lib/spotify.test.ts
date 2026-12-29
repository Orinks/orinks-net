import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { playlistUrl, updatePlaylists } from "@/lib/playlists";
import { setSpotifyCacheStoreForTests } from "@/lib/spotify-cache";
import {
  SPOTIFY_FAILURE_COOLDOWN_SECONDS,
  SPOTIFY_UPDATES_FRESH_SECONDS,
  SPOTIFY_UPDATES_STALE_SECONDS,
  getSpotifyPlaylistTrackUpdates,
  parseRetryAfter,
} from "@/lib/spotify";

const START = Date.parse("2026-11-05T04:00:00Z");

function tokenResponse() {
  return new Response(JSON.stringify({ access_token: "test-access", token_type: "Bearer", expires_in: 3600 }));
}

function itemsResponse(name: string) {
  return new Response(
    JSON.stringify({
      total: 1,
      items: [
        {
          added_at: "2026-11-01T00:00:00Z",
          item: { name, type: "track", external_urls: { spotify: "https://open.spotify.com/track/x" }, artists: [{ name: "Artist" }] },
        },
      ],
    }),
  );
}

function quotaResponse(retryAfter?: string) {
  return new Response(
    JSON.stringify({ error: { status: 429, message: "Too many requests", reason: "QUOTA_EXCEEDED" } }),
    { status: 429, headers: retryAfter ? { "Retry-After": retryAfter } : {} },
  );
}

function mockSpotify(items: (url: string) => Response) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input);
    return url.includes("accounts.spotify.com") ? tokenResponse() : items(url);
  });
}

function playlistCalls(fetchMock: ReturnType<typeof mockSpotify>) {
  return fetchMock.mock.calls.filter(([input]: [unknown, ...unknown[]]) => String(input).includes("/v1/playlists/")).length;
}

describe("cached Spotify playlist updates", () => {
  beforeEach(() => {
    setSpotifyCacheStoreForTests(null);
    vi.stubEnv("SPOTIFY_CLIENT_ID", "id");
    vi.stubEnv("SPOTIFY_CLIENT_SECRET", "secret");
    vi.stubEnv("SPOTIFY_REFRESH_TOKEN", "refresh");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  test("a fresh copy is served for three hours without calling Spotify again", async () => {
    const fetchMock = mockSpotify(() => itemsResponse("Song A"));
    const threeHours = 3 * 60 * 60_000;
    expect(SPOTIFY_UPDATES_FRESH_SECONDS * 1000).toBe(threeHours);

    const first = await getSpotifyPlaylistTrackUpdates(START);
    expect(first).toEqual(
      updatePlaylists.map((playlist) => ({
        title: "Song A",
        description: `Artist added to ${playlist.title}.`,
        href: "https://open.spotify.com/track/x",
        playlistId: playlist.id,
        playlistTitle: playlist.title,
        source: "Spotify",
        publishedAt: "2026-11-01T00:00:00Z",
        kind: "playlist-track",
      })),
    );
    expect(first).toHaveLength(updatePlaylists.length);
    expect(playlistCalls(fetchMock)).toBe(updatePlaylists.length * 2);

    for (const elapsed of [45 * 60_000, threeHours - 1]) {
      const again = await getSpotifyPlaylistTrackUpdates(START + elapsed);
      expect(again).toEqual(first);
      expect(fetchMock).toHaveBeenCalledTimes(updatePlaylists.length * 2 + 1);
    }

    await getSpotifyPlaylistTrackUpdates(START + threeHours);
    expect(fetchMock).toHaveBeenCalledTimes((updatePlaylists.length * 2 + 1) * 2);
  });

  test("a 429 serves the last good copy, keeps it, and waits out Retry-After", async () => {
    let quota = false;
    const fetchMock = mockSpotify(() => (quota ? quotaResponse("3600") : itemsResponse("Song A")));
    const good = await getSpotifyPlaylistTrackUpdates(START);

    quota = true;
    const stale = START + (SPOTIFY_UPDATES_FRESH_SECONDS + 60) * 1000;
    expect(await getSpotifyPlaylistTrackUpdates(stale)).toEqual(good);
    const callsAfter429 = fetchMock.mock.calls.length;

    // Inside Retry-After nothing is asked of Spotify.
    expect(await getSpotifyPlaylistTrackUpdates(stale + 30 * 60_000)).toEqual(good);
    expect(fetchMock.mock.calls.length).toBe(callsAfter429);

    // Past it Spotify is asked again, and the good copy still survives a second 429.
    expect(await getSpotifyPlaylistTrackUpdates(stale + 61 * 60_000)).toEqual(good);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfter429);

    // Once Spotify recovers, the copy is replaced.
    quota = false;
    fetchMock.mockImplementation(async (input) =>
      String(input).includes("accounts.spotify.com") ? tokenResponse() : itemsResponse("Song B"),
    );
    const recovered = await getSpotifyPlaylistTrackUpdates(stale + 3 * 60 * 60_000);
    expect(recovered[0]?.title).toBe("Song B");
  });

  function song(name: string, minute: number, type = "track") {
    return {
      added_at: new Date(Date.UTC(2026, 10, 1, 0, minute)).toISOString(),
      item: { name, type, artists: [{ name: "Artist" }] },
    };
  }

  function mockPlaylists(data: (id: string) => ReturnType<typeof song>[]) {
    return mockSpotify((input) => {
      const url = new URL(input);
      const id = url.pathname.split("/")[3];
      const items = data(id ?? "");
      if (url.searchParams.get("fields") === "total") {
        return new Response(JSON.stringify({ total: items.length }));
      }
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = Number(url.searchParams.get("limit") ?? 50);
      return new Response(JSON.stringify({ total: items.length, items: items.slice(offset, offset + limit) }));
    });
  }

  test.each([0, 1, 10, 50, 51, 214])("with %i items, reads at most the last 50 of each playlist", async (size) => {
    const firstId = updatePlaylists[0]?.id;
    const items = Array.from({ length: size }, (_, i) => song(`Song ${i}`, i));
    const fetchMock = mockPlaylists((id) => (id === firstId ? items : []));

    const result = await getSpotifyPlaylistTrackUpdates(START);
    const expected = items.slice(-50).reverse();
    expect(result.map((item) => item.title)).toEqual(expected.map((item) => item.item.name));
    expect(result.map((item) => item.publishedAt)).toEqual(expected.map((item) => item.added_at));

    const urls = fetchMock.mock.calls
      .map(([input]: [unknown, ...unknown[]]) => String(input))
      .filter((url) => url.includes("/v1/playlists/"))
      .map((url) => new URL(url));
    expect(urls).toHaveLength(updatePlaylists.length + (size > 0 ? 1 : 0));
    for (const playlist of updatePlaylists) {
      const calls = urls.filter((url) => url.pathname === `/v1/playlists/${playlist.id}/items`);
      expect(Object.fromEntries(calls[0]!.searchParams)).toEqual({ fields: "total", limit: "1", market: "US" });
      if (playlist.id === firstId && size > 0) {
        expect(calls).toHaveLength(2);
        expect(Object.fromEntries(calls[1]!.searchParams)).toEqual({
          fields: "total,items(added_at,item(name,type,external_urls.spotify,artists(name)))",
          limit: "50",
          market: "US",
          offset: String(Math.max(0, size - 50)),
        });
      } else {
        expect(calls).toHaveLength(1);
      }
    }
  });

  test("sorts the tail by when songs were added and skips non-tracks and unavailable items", async () => {
    const firstId = updatePlaylists[0]?.id;
    mockSpotify((input) => {
      const url = new URL(input);
      if (!url.pathname.includes(firstId ?? "missing")) {
        return new Response(JSON.stringify({ total: 0 }));
      }
      if (url.searchParams.get("fields") === "total") {
        return new Response(JSON.stringify({ total: 5 }));
      }
      return new Response(
        JSON.stringify({
          total: 5,
          items: [
            song("Newest", 30),
            song("Older", 10),
            song("Podcast", 40, "episode"),
            { added_at: "2026-11-02T00:00:00Z", item: null },
            { added_at: null, item: { name: "Undated", type: "track" } },
          ],
        }),
      );
    });

    const result = await getSpotifyPlaylistTrackUpdates(START);
    expect(result.map((item) => item.title)).toEqual(["Newest", "Older"]);
    expect(result[0]?.href).toBe(playlistUrl(firstId ?? ""));
  });

  test("a 429 on the tail request keeps the last good copy and starts the cooldown", async () => {
    const fetchMock = mockSpotify((input) =>
      new URL(input).searchParams.get("fields") === "total"
        ? new Response(JSON.stringify({ total: 120 }))
        : itemsResponse("Song A"),
    );
    const good = await getSpotifyPlaylistTrackUpdates(START);

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("accounts.spotify.com")) return tokenResponse();
      return new URL(url).searchParams.get("fields") === "total"
        ? new Response(JSON.stringify({ total: 120 }))
        : quotaResponse("3600");
    });
    const stale = START + SPOTIFY_UPDATES_FRESH_SECONDS * 1000;
    expect(await getSpotifyPlaylistTrackUpdates(stale)).toEqual(good);
    const calls = fetchMock.mock.calls.length;
    expect(await getSpotifyPlaylistTrackUpdates(stale + 30 * 60_000)).toEqual(good);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  test("a missing total keeps the last good copy instead of replacing it", async () => {
    const fetchMock = mockSpotify(() => itemsResponse("Song A"));
    const good = await getSpotifyPlaylistTrackUpdates(START);
    fetchMock.mockImplementation(async (input) =>
      String(input).includes("accounts.spotify.com")
        ? tokenResponse()
        : new Response(JSON.stringify({})),
    );
    expect(await getSpotifyPlaylistTrackUpdates(START + SPOTIFY_UPDATES_FRESH_SECONDS * 1000)).toEqual(good);
  });

  test("with no good copy a 429 returns nothing and holds off for the default cooldown", async () => {
    const fetchMock = mockSpotify(() => quotaResponse());

    expect(await getSpotifyPlaylistTrackUpdates(START)).toEqual([]);
    const calls = fetchMock.mock.calls.length;
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("QUOTA_EXCEEDED"));

    expect(await getSpotifyPlaylistTrackUpdates(START + (SPOTIFY_FAILURE_COOLDOWN_SECONDS - 60) * 1000)).toEqual([]);
    expect(fetchMock.mock.calls.length).toBe(calls);

    expect(await getSpotifyPlaylistTrackUpdates(START + (SPOTIFY_FAILURE_COOLDOWN_SECONDS + 60) * 1000)).toEqual([]);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(calls);
  });

  test("a partial failure is not stored, so the full good copy stays", async () => {
    const good = await (async () => {
      mockSpotify(() => itemsResponse("Song A"));
      return getSpotifyPlaylistTrackUpdates(START);
    })();
    vi.restoreAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const firstId = updatePlaylists[0]?.id ?? "";
    mockSpotify((url) => (url.includes(firstId) ? quotaResponse() : itemsResponse("Song B")));

    expect(await getSpotifyPlaylistTrackUpdates(START + SPOTIFY_UPDATES_STALE_SECONDS * 500)).toEqual(good);
  });
});

describe("parseRetryAfter", () => {
  test("reads seconds and HTTP dates", () => {
    expect(parseRetryAfter("120")).toBe(120);
    expect(parseRetryAfter("Thu, 05 Nov 2026 04:10:00 GMT", START)).toBe(600);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});
