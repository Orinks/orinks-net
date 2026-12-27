import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const getReleaseGroupsMock = vi.hoisted(() => vi.fn());
const noStoreMock = vi.hoisted(() => vi.fn());

vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  unstable_noStore: noStoreMock,
}));

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();

  return {
    ...actual,
    getReleaseGroups: getReleaseGroupsMock,
  };
});

import type { GitHubRelease } from "@/lib/github";
import { ReleaseDownloads } from "./ReleaseDownloads";

describe("ReleaseDownloads", () => {
  beforeEach(() => {
    getReleaseGroupsMock.mockReset();
    noStoreMock.mockReset();
  });

  test("shows plain retry guidance and a native fallback link", async () => {
    getReleaseGroupsMock.mockRejectedValue(new Error("GitHub releases request failed: 403"));

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }),
    );

    expect(markup).toContain("Downloads are temporarily unavailable");
    expect(markup).toContain("Please try again in a few minutes");
    expect(markup).toContain('href="https://github.com/orinks-games/Freight-Fate/releases"');
    expect(markup).not.toContain("403");
    expect(markup).not.toContain('role="status"');
    // A failed lookup is never stored as the page.
    expect(noStoreMock).toHaveBeenCalledTimes(1);
  });

  test("a good lookup leaves the page cacheable", async () => {
    getReleaseGroupsMock.mockResolvedValue({ stable: undefined, nightlies: [] });
    renderToStaticMarkup(await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }));
    expect(noStoreMock).not.toHaveBeenCalled();
  });

  test("keeps rendered note headings inside each release hierarchy", async () => {
    const baseRelease = {
      assets: [],
      body: "## Changes",
      html_url: "https://github.com/orinks-games/Freight-Fate/releases/tag/test",
      name: "Test release",
      prerelease: false,
      published_at: "2026-07-13T00:00:00Z",
      tag_name: "test",
    };

    getReleaseGroupsMock.mockResolvedValue({
      stable: { ...baseRelease, body_html: "<h2>Stable changes</h2><h3>Details</h3>" },
      nightlies: [
        {
          ...baseRelease,
          body_html: "<h2>Preview changes</h2><h3>Details</h3>",
          name: "Developer snapshot test",
          prerelease: true,
          tag_name: "alpha-20261227034458",
        },
      ],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }),
    );

    expect(markup).toContain("<h4>Stable changes</h4><h5>Details</h5>");
    expect(markup).toContain("<h4>Preview changes</h4><h5>Details</h5>");
    expect(markup).toContain("Latest alpha release");
    expect(markup).not.toContain("Latest beta release");
  });

  test("links the published Android APK only in its own preview and counts it once", async () => {
    const root = "https://github.com/orinks-games/Freight-Fate/releases";
    const tag = "1.9-tester-20261217";
    const apk = `FreightFate-${tag}-android-arm64.apk`;
    const asset = (version: string, name: string, download_count: number) => ({
      name,
      download_count,
      browser_download_url: `${root}/download/${version}/${name}`,
    });
    getReleaseGroupsMock.mockResolvedValue({
      stable: {
        assets: [asset("v1.9.8", "FreightFate-v1.9.8-windows-portable.zip", 2)],
        html_url: `${root}/tag/v1.9.8`,
        body: null,
        name: "Freight Fate 1.9.8",
        tag_name: "v1.9.8",
        prerelease: false,
        published_at: "2026-12-16T03:21:54Z",
      },
      nightlies: [{
        assets: [
          asset(tag, apk, 7),
          asset(tag, `${apk}.sha256`, 4),
          asset(tag, "game.aab", 1),
          asset(tag, `FreightFate-${tag}-windows-portable.zip`, 5),
        ],
        html_url: `${root}/tag/${tag}`,
        body: null,
        name: "Freight Fate Beta 2026-12-17",
        tag_name: tag,
        prerelease: true,
        published_at: "2026-12-17T15:36:25Z",
      }],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }),
    );
    const [stable, preview] = markup.split("</article>");
    expect(stable).not.toContain(".apk");
    expect(stable).toContain("Total downloads: 2");
    expect(preview).toContain(`href="${root}/download/${tag}/${apk}"`);
    expect(preview.match(/>Android APK</g)).toHaveLength(1);
    expect(preview).toContain("Latest beta release");
    expect(preview).not.toContain("Latest alpha release");
    expect(preview).not.toContain("Android ARM64 APK");
    expect(preview).toContain("Total downloads: 12");
    expect(preview).not.toContain(".sha256");
    expect(preview).not.toContain(".aab");
  });

  test("names the channel in each translated heading and keeps download links short", async () => {
    const release = (tag: string, prerelease: boolean): GitHubRelease => ({
      html_url: `https://github.com/orinks-games/Freight-Fate/releases/tag/${tag}`,
      body: null,
      tag_name: tag,
      name: tag,
      published_at: "2026-12-17T00:00:00Z",
      prerelease,
      assets: [{
        name: `FreightFate-${tag}-android-arm64.apk`,
        browser_download_url: `https://github.com/orinks-games/Freight-Fate/releases/download/${tag}/FreightFate-${tag}-android-arm64.apk`,
        download_count: 1,
      }],
    });
    getReleaseGroupsMock.mockResolvedValue({
      stable: release("v1.9.9", false),
      nightlies: [release("2.0-tester-20261226", true), release("alpha-20261227034458", true)],
    });
    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate", locale: "es" }),
    );
    const links = Array.from(markup.matchAll(/<a [^>]*href="[^"]+\.apk"[^>]*>(.*?)<\/a>/g), (m) =>
      m[1].replace(/<[^>]+>/g, ""),
    );
    const channels = ["Versión estable", "Última versión beta", "Última versión alfa"];
    expect(links).toEqual(["APK para Android", "APK para Android", "APK para Android"]);
    expect(Array.from(markup.matchAll(/<h3 [^>]*id="(?:stable|beta|alpha)">([^<]+)<\/h3>/g), (m) => m[1])).toEqual(channels);
  });

  test("lists the Apple Silicon zip once and still counts the updater copy's downloads", async () => {
    const asset = (name: string, download_count: number) => ({
      name,
      download_count,
      browser_download_url: `https://github.com/orinks-games/Freight-Fate/releases/download/v1.9.3/${name}`,
    });

    getReleaseGroupsMock.mockResolvedValue({
      stable: {
        assets: [
          asset("FreightFate-v1.9.3-macos-arm64.zip", 5),
          asset("FreightFate-v1.9.3-macos.zip", 7),
          asset("FreightFate-v1.9.3-windows-portable.zip", 10),
          asset("FreightFate-v1.9.3-translation-kit.zip", 0),
        ],
        body: "",
        body_html: null,
        html_url: "https://github.com/orinks-games/Freight-Fate/releases/tag/v1.9.3",
        name: "Freight Fate 1.9.3",
        prerelease: false,
        published_at: "2026-10-07T00:00:00Z",
        tag_name: "v1.9.3",
      },
      nightlies: [],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }),
    );

    expect(markup).toContain("FreightFate-v1.9.3-macos-arm64.zip");
    expect(markup).not.toContain("FreightFate-v1.9.3-macos.zip");
    expect(markup.match(/macOS ZIP archive/g)).toHaveLength(1);
    expect(markup).not.toContain("translation-kit");
    expect(markup).not.toContain(">ZIP archive<");
    expect(markup).toContain("Total downloads: 22");
  });

  test("lists each Wicket's platform once, leaving out the copies built for other update channels", async () => {
    const asset = (name: string, download_count: number) => ({
      name,
      download_count,
      browser_download_url: `https://github.com/orinks-games/wickets/releases/download/v1.8.3/${name}`,
    });

    getReleaseGroupsMock.mockResolvedValue({
      stable: {
        assets: [
          asset("update-beta-windows-x64.json", 0),
          asset("update-stable-windows-x64.json", 0),
          asset("wickets-1.8.3-linux-x64-for-beta.tar.gz", 1),
          asset("wickets-1.8.3-linux-x64.tar.gz", 2),
          asset("wickets-1.8.3-macos-arm64-for-beta.index.json", 0),
          asset("wickets-1.8.3-macos-arm64-for-beta.zip", 3),
          asset("wickets-1.8.3-macos-arm64.zip", 4),
          asset("wickets-1.8.3-windows-x64-for-alpha.zip", 5),
          asset("wickets-1.8.3-windows-x64-for-beta.zip", 6),
          asset("wickets-1.8.3-windows-x64.zip", 7),
        ],
        body: "",
        body_html: null,
        html_url: "https://github.com/orinks-games/wickets/releases/tag/v1.8.3",
        name: "Wicket's 1.8.3",
        prerelease: false,
        published_at: "2026-11-25T00:00:00Z",
        tag_name: "v1.8.3",
      },
      nightlies: [],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Wicket's", repo: "wickets" }),
    );

    expect(markup).not.toContain("-for-");
    expect(markup.match(/Linux tarball x64/g)).toHaveLength(1);
    expect(markup.match(/macOS ZIP archive ARM64/g)).toHaveLength(1);
    expect(markup.match(/Windows ZIP archive x64/g)).toHaveLength(1);
    expect(markup).toContain("wickets-1.8.3-windows-x64.zip");
  });

  test("sends PortkeyDrop's fallback link to its new maintainer's releases", async () => {
    getReleaseGroupsMock.mockRejectedValue(new Error("GitHub releases request failed: 404"));

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "PortkeyDrop", repo: "PortkeyDrop" }),
    );

    expect(markup).toContain('href="https://github.com/Nick6489/PortkeyDrop/releases"');
  });

  test("leaves out the build notification signup when a project does not send them", async () => {
    getReleaseGroupsMock.mockResolvedValue({ stable: undefined, nightlies: [] });

    const withSignup = renderToStaticMarkup(
      await ReleaseDownloads({ productName: "Freight Fate", repo: "Freight-Fate" }),
    );
    const withoutSignup = renderToStaticMarkup(
      await ReleaseDownloads({
        buildNotifications: false,
        productName: "PortkeyDrop",
        repo: "PortkeyDrop",
      }),
    );

    expect(withSignup).toContain("Build notifications");
    expect(withoutSignup).not.toContain("Build notifications");
    expect(withoutSignup).not.toContain('role="status"');
  });

  test("a game with only beta releases lists the newest without a missing-stable line", async () => {
    getReleaseGroupsMock.mockResolvedValue({
      stable: undefined,
      nightlies: [
        {
          assets: [
            {
              browser_download_url: "https://example.test/FreightFateDispatch-v0.1.4-windows-portable.zip",
              download_count: 3,
              name: "FreightFateDispatch-v0.1.4-windows-portable.zip",
            },
          ],
          body: null,
          body_html: null,
          html_url: "https://github.com/orinks-games/freight-fate-dispatch/releases/tag/v0.1.4",
          name: "Dispatch v0.1.4",
          prerelease: true,
          published_at: "2026-10-13T16:40:24Z",
          tag_name: "v0.1.4",
        },
      ],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({
        buildNotifications: false,
        prerelease: "beta",
        productName: "Freight Fate: Dispatch",
        repo: "freight-fate-dispatch",
      }),
    );

    expect(markup).toContain("Latest beta release");
    expect(markup).toContain("Windows portable");
    expect(markup).not.toContain("No stable release");
    expect(markup).not.toContain("latest stable release");
  });

  test("without its own heading the list starts at the release, one level up", async () => {
    getReleaseGroupsMock.mockResolvedValue({
      stable: {
        assets: [],
        body: "## Changes",
        body_html: "<h2>Changes</h2>",
        html_url: "https://github.com/orinks-games/freight-fate-dispatch/releases/tag/v1.0.0",
        name: "Dispatch v1.0.0",
        prerelease: false,
        published_at: "2026-11-13T23:35:09Z",
        tag_name: "v1.0.0",
      },
      nightlies: [],
    });

    const markup = renderToStaticMarkup(
      await ReleaseDownloads({
        buildNotifications: false,
        heading: false,
        productName: "Freight Fate: Dispatch",
        repo: "freight-fate-dispatch",
      }),
    );

    expect(markup).not.toContain("Download Freight Fate: Dispatch");
    expect(markup).not.toContain("aria-labelledby");
    expect(markup).toMatch(/<h2[^>]*>Dispatch v1\.0\.0<\/h2>/);
    expect(markup).toMatch(/<h3[^>]*>Changes<\/h3>/);
  });
});
