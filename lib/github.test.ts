import { beforeEach, describe, expect, test, vi } from "vitest";

const cacheCalls = vi.hoisted(
  () => [] as Array<{ keyParts: string[]; revalidate?: number; tags?: string[] }>,
);
// Stands in for the Next.js Data Cache. It has to actually memoize: the bug
// this file guards against was storing a *failed* render, which a pass-through
// mock cannot tell apart from a successful one.
const cacheStore = vi.hoisted(() => new Map<string, unknown>());
const deploymentReleases = vi.hoisted(() => [] as import("./github").GitHubRelease[]);
vi.mock("@/data/freight-fate-release-fallback.json", () => ({ default: deploymentReleases }));

vi.mock("next/cache", () => ({
  unstable_cache: <Args extends unknown[], Result>(
    callback: (...args: Args) => Promise<Result>,
    keyParts: string[],
    options?: { revalidate?: number; tags?: string[] },
  ) => {
    cacheCalls.push({ keyParts, revalidate: options?.revalidate, tags: options?.tags });

    return async (...args: Args): Promise<Result> => {
      const key = JSON.stringify([keyParts, args]);

      if (cacheStore.has(key)) {
        return cacheStore.get(key) as Result;
      }

      // A rejection is never stored, matching the real cache.
      const result = await callback(...args);
      cacheStore.set(key, result);
      return result;
    };
  },
}));

import {
  downloadAssetLabel,
  repoSlug,
  getLatestStableRelease,
  getReleaseGroups,
  getReleases,
  renderMarkdown,
  resetGitHubFallbackForTests,
  stripSnapshotPreamble,
  withGitHubFallback,
} from "./github";

describe("download labels", () => {
  test("keeps the Android APK label short regardless of the filename", () => {
    expect(downloadAssetLabel("FreightFate-1.9-tester-20261217-android-arm64.apk")).toBe("Android APK");
    expect(downloadAssetLabel("FreightFate-v2.0.1-android-aarch64.APK")).toBe("Android APK");
    expect(downloadAssetLabel("app.apk")).toBe("Android APK");
  });

  test("names the platform on every Wicket's package", () => {
    expect(downloadAssetLabel("wickets-1.1.0-windows-x64.zip")).toBe("Windows ZIP archive x64");
    expect(downloadAssetLabel("wickets-1.1.0-macos-arm64.zip")).toBe("macOS ZIP archive ARM64");
    expect(downloadAssetLabel("wickets-1.1.0-linux-x64.tar.gz")).toBe("Linux tarball x64");
  });
});

describe("Dispatch packages", () => {
  test("names the platform on every Freight Fate: Dispatch package", () => {
    expect(downloadAssetLabel("FreightFateDispatch-v0.1.4-windows-portable.zip")).toBe("Windows portable");
    expect(downloadAssetLabel("FreightFateDispatch-v0.1.4-macos-arm64.zip")).toBe("macOS ZIP archive ARM64");
    expect(downloadAssetLabel("FreightFateDispatch-v0.1.4-linux-x64.tar.gz")).toBe("Linux tarball x64");
    expect(repoSlug("freight-fate-dispatch")).toBe("orinks-games/freight-fate-dispatch");
  });
});

describe("snapshot preamble", () => {
  const preamble =
    "Preview snapshot for players who want the newest features before the next stable " +
    "release. Expect rough edges; your save files stay compatible whenever possible, but " +
    "back them up first.";

  test("the downloads page opens on the first section, not the boilerplate", () => {
    const body = `${preamble}\n\n## Changes since the previous snapshot\n\n## Changed\n- **Fog is silent now.** Gone.\n`;

    expect(stripSnapshotPreamble(body)).toBe("## Changed\n- **Fog is silent now.** Gone.");
  });

  test("a first snapshot's framing goes the same way, footer kept", () => {
    const body = `${preamble}\r\n\r\n## Changes in this snapshot\r\n\r\n### Added\r\n- **A thing.**\r\n\r\n## Complete change list\r\n\r\nRead CHANGELOG.md.`;

    expect(stripSnapshotPreamble(body)).toBe(
      "### Added\n- **A thing.**\n\n## Complete change list\n\nRead CHANGELOG.md.",
    );
  });

  test("stable notes and empty bodies pass through untouched", () => {
    expect(stripSnapshotPreamble("## Fixed\n- **Stable fix.**")).toBe("## Fixed\n- **Stable fix.**");
    expect(stripSnapshotPreamble(null)).toBeNull();
    expect(stripSnapshotPreamble("")).toBe("");
  });
});

describe("GitHub response caching", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    cacheStore.clear();
    resetGitHubFallbackForTests();
  });

  test("persists release and rendered-note responses with bounded revalidation", () => {
    expect(cacheCalls).toEqual([
      {
        keyParts: ["github-releases"],
        revalidate: 600,
        tags: ["github-releases"],
      },
      {
        // The latest-stable lookup shares the releases tag so one
        // revalidation still refreshes both halves of the downloads page.
        keyParts: ["github-releases"],
        revalidate: 600,
        tags: ["github-releases"],
      },
      {
        keyParts: ["github-rendered-markdown"],
        revalidate: 86_400,
        // Tagged so a new build can drop rendered notes. Untagged, a failed
        // render stuck around for a day with no way to purge it.
        tags: ["github-rendered-markdown"],
      },
    ]);
  });

  test("sends a User-Agent, which GitHub requires and the Workers runtime does not add", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    await getReleases("Spectra");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: expect.objectContaining({ "User-Agent": "orinks.net" }) }),
    );
  });

  test("keeps upstream requests private to the cache fill", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    await expect(getReleases("Freight-Fate")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/orinks-games/Freight-Fate/releases?per_page=20",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  test("reads PortkeyDrop from its new maintainer's account", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    await expect(getReleases("PortkeyDrop")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/Nick6489/PortkeyDrop/releases?per_page=20",
      expect.anything(),
    );
  });

  test("caches rendered release notes independently by their arguments", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("<p>Fixed.</p>", { status: 200 }),
    );

    await expect(renderMarkdown("Fixed.", "Freight-Fate")).resolves.toBe("<p>Fixed.</p>");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/markdown",
      expect.objectContaining({ cache: "no-store", method: "POST" }),
    );
  });

  test("a failed render is not cached, so the next request retries", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 403 }))
      .mockResolvedValueOnce(new Response("<p>Fixed.</p>", { status: 200 }));

    // The caller degrades gracefully...
    await expect(renderMarkdown("Fixed.", "Freight-Fate")).resolves.toBeNull();
    // ...but the failure must not become the cached answer. Returning null from
    // inside unstable_cache pinned raw markdown on the downloads page for a day.
    await expect(renderMarkdown("Fixed.", "Freight-Fate")).resolves.toBe("<p>Fixed.</p>");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("finding the stable release behind a wall of snapshots", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    cacheStore.clear();
    deploymentReleases.length = 0;
    resetGitHubFallbackForTests();
  });

  const release = (tag: string, prerelease: boolean) => ({
    tag_name: tag,
    name: tag,
    prerelease,
    draft: false,
    body: "",
    published_at: "2026-09-21T00:00:00Z",
    html_url: `https://github.com/orinks-games/Freight-Fate/releases/tag/${tag}`,
    assets: [],
  });

  test("asks GitHub for the latest release rather than scanning a page", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify(release("v1.8.8.1", false)), { status: 200 }));

    await expect(getLatestStableRelease("Freight-Fate")).resolves.toMatchObject({
      tag_name: "v1.8.8.1",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/orinks-games/Freight-Fate/releases/latest",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  test("a repo with nothing but prereleases has no stable release, not an error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("", { status: 404 }));

    await expect(getLatestStableRelease("Freight-Fate")).resolves.toBeNull();
  });

  test("finds stable and alpha behind a full page of Freight Fate betas", async () => {
    // The outage this guards: a preview snapshot every night pushed v1.8.8.1
    // past the 20 releases the list request returns, and the downloads page
    // told every player there was no stable game to download.
    const snapshots = Array.from({ length: 20 }, (_, index) => ({
      ...release(`1.9-tester-202609${30 - index}`, true),
      published_at: `2026-09-${30 - index}T00:00:00Z`,
    }));
    const stable = { ...release("v1.8.8.1", false), published_at: "2026-08-30T00:00:00Z" };
    const alpha = { ...release("alpha-20260902123456", true), published_at: "2026-09-02T12:34:56Z" };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/releases/latest")) {
        return new Response(JSON.stringify(stable), { status: 200 });
      }
      if (url.includes("&page=2")) {
        return new Response(JSON.stringify([alpha, stable]), { status: 200 });
      }
      if (url.includes("/releases?")) {
        return new Response(JSON.stringify(snapshots), { status: 200 });
      }
      return new Response("<p></p>", { status: 200 });
    });

    const groups = await getReleaseGroups("Freight-Fate");

    expect(groups.stable?.tag_name).toBe("v1.8.8.1");
    expect(groups.nightlies.map((r) => r.tag_name)).toEqual([snapshots[0].tag_name, alpha.tag_name]);
  });

  test("a cold Worker can still show downloads during an outage and recover on the next visit", async () => {
    const stable = { ...release("v1.9.0", false), published_at: "2026-09-01T00:00:00Z" };
    const beta = { ...release("2.0-tester-20260921", true), body: "News", body_html: "<p>News</p>" };
    const alpha = release("alpha-20260921080000", true);
    deploymentReleases.push(stable, beta, alpha);
    const api = vi.spyOn(globalThis, "fetch")
      .mockImplementationOnce(async () => new Response(null, { status: 503 }))
      .mockImplementationOnce(async () => new Response(null, { status: 503 }))
      .mockImplementation(async (input) => Response.json(
        String(input).endsWith("/latest") ? stable : [{ ...alpha, tag_name: "alpha-20260921100000" }, stable],
      ));

    const offline = await getReleaseGroups("Freight-Fate");
    expect(offline.stable?.tag_name).toBe(stable.tag_name);
    expect(offline.nightlies.map((r) => r.tag_name)).toEqual([beta.tag_name, alpha.tag_name]);
    expect(offline.nightlies[0].body_html).toBe(beta.body_html);
    expect(api).toHaveBeenCalledTimes(2);
    const recovered = await getReleaseGroups("Freight-Fate");
    expect(recovered.nightlies.map((r) => r.tag_name)).toEqual(["alpha-20260921100000"]);
  });

  test("rechecks Freight Fate on every visit and updates the three channels independently", async () => {
    const at = (tag: string, prerelease: boolean, published_at: string) => ({
      ...release(tag, prerelease),
      published_at,
    });
    let stable = at("v1.9.0", false, "2026-10-04T16:03:50Z");
    let list = [
      stable,
      at("1.9-tester-20261004", true, "2026-10-04T04:16:00Z"),
      at("alpha-20261004051000", true, "2026-10-04T05:10:00Z"),
    ];
    const unchanged: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, options) => {
      const latest = String(input).endsWith("/releases/latest");
      const tag = latest ? stable.tag_name : list[0].tag_name;
      const etag = `"${latest ? "stable" : "list"}-${tag}"`;
      if (new Headers(options?.headers).get("if-none-match") === etag) {
        unchanged.push(tag);
        return new Response(null, { status: 304 });
      }
      return Response.json(latest ? stable : list, { headers: { etag } });
    });
    expect((await getReleaseGroups("Freight-Fate")).nightlies).toEqual([]);

    // No timer, cache clear or release notification between these requests.
    list = [
      { ...at("2.0-tester-20261008", true, "2026-10-08T04:16:00Z"), draft: true },
      at("alpha-20261007041600", true, "2026-10-07T04:16:00Z"),
      at("1.9-tester-20261006", true, "2026-10-06T04:16:00Z"),
      at("alpha-20261006041800", true, "2026-10-06T04:18:00Z"),
      at("1.9-tester-20261005", true, "2026-10-05T04:16:00Z"),
      stable,
    ];
    const groups = await getReleaseGroups("Freight-Fate");
    expect(groups.nightlies.map((r) => r.tag_name)).toEqual(["1.9-tester-20261006", "alpha-20261007041600"]);
    expect(unchanged).toEqual(["v1.9.0"]);

    stable = at("v1.9.1", false, "2026-10-06T12:00:00Z");
    const refreshed = await getReleaseGroups("Freight-Fate");
    expect(refreshed.stable?.tag_name).toBe("v1.9.1");
    expect(refreshed.nightlies.map((r) => r.tag_name)).toEqual(["alpha-20261007041600"]);
    expect(unchanged).toEqual(["v1.9.0", "2.0-tester-20261008"]);
  });

  test("skips a snapshot with no user-facing changes", async () => {
    const quiet =
      "Preview snapshot for players who want the newest features.\n\n" +
      "## Changes since the previous snapshot\n\n- No user-facing changes\n";
    const at = (tag: string, published_at: string, body: string) => ({
      ...release(tag, true),
      published_at,
      body,
    });
    const stable = { ...release("v1.9.3", false), published_at: "2026-10-07T00:04:35Z" };
    const serve = (list: unknown[]) =>
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/releases/latest")) {
          return new Response(JSON.stringify(stable), { status: 200 });
        }
        if (url.includes("/releases?")) {
          return new Response(JSON.stringify(list), { status: 200 });
        }
        return new Response("<p></p>", { status: 200 });
      });

    serve([at("1.9-tester-20261007", "2026-10-07T04:15:32Z", quiet), stable]);
    expect((await getReleaseGroups("Freight-Fate")).nightlies).toEqual([]);

    vi.restoreAllMocks();
    cacheStore.clear();
    serve([
      at("1.9-tester-20261009", "2026-10-09T04:15:00Z", quiet),
      at("1.9-tester-20261008", "2026-10-08T04:15:00Z", "## Fixed\n- **A real fix.**"),
      stable,
    ]);
    const groups = await getReleaseGroups("Freight-Fate");
    expect(groups.nightlies.map((r) => r.tag_name)).toEqual(["1.9-tester-20261008"]);
  });
});

describe("riding out a GitHub failure", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    cacheStore.clear();
    resetGitHubFallbackForTests();
  });

  test("a failed lookup hands back the last good answer and stops asking for five minutes", async () => {
    const load = vi.fn<() => Promise<string>>()
      .mockResolvedValueOnce("v1")
      .mockRejectedValue(new Error("403"));
    const start = 1_000_000;

    expect(await withGitHubFallback("releases:Spectra", load, start)).toBe("v1");
    expect(await withGitHubFallback("releases:Spectra", load, start + 1_000)).toBe("v1");
    expect(load).toHaveBeenCalledTimes(2);

    // Inside the backoff nothing is fetched at all.
    expect(await withGitHubFallback("releases:Spectra", load, start + 60_000)).toBe("v1");
    expect(load).toHaveBeenCalledTimes(2);

    // Past it, GitHub is asked again.
    expect(await withGitHubFallback("releases:Spectra", load, start + 1_000 + 5 * 60_000)).toBe("v1");
    expect(load).toHaveBeenCalledTimes(3);
  });

  test("with nothing to fall back on the failure is thrown, then held off", async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValue(new Error("403"));

    await expect(withGitHubFallback("latest:saltwake", load, 0)).rejects.toThrow("403");
    await expect(withGitHubFallback("latest:saltwake", load, 1_000)).rejects.toThrow("waiting out");
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("a release list that failed to refresh keeps the page's downloads", async () => {
    const releases = [{ tag_name: "v1.0.0", name: "v1.0.0", prerelease: false, assets: [] }];
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify(releases), { status: 200 }))
      .mockResolvedValueOnce(new Response("rate limited", { status: 403 }));

    expect(await getReleases("Spectra")).toEqual(releases);
    cacheStore.clear();
    expect(await getReleases("Spectra")).toEqual(releases);
  });
});
