import { describe, expect, test } from "vitest";
import { parseWorldTourRelease, worldTourRelease } from "./santas-world-tour-release";

describe("santas-world-tour release manifest", () => {
  test("parses the verified Windows, macOS, and Linux v1.0.0 downloads", () => {
    expect(worldTourRelease).not.toBeNull();
    expect(worldTourRelease?.version).toBe("1.0.0");
    expect(worldTourRelease?.releaseHref).toBe("https://github.com/orinks-games/santas-world-tour/releases/tag/v1.0.0");
    expect(worldTourRelease?.downloads.map((d) => d.id)).toEqual(["windows", "macos", "linux"]);

    const checksumHref = "https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/SHA256SUMS.txt";
    const [windows, macos, linux] = worldTourRelease!.downloads;
    expect(windows.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/santas-world-tour-1.0.0-windows-x64.zip");
    expect(windows.sha256).toBe("b9034c83cde572168797ec732ad73b191545c780c038c1c553f086b07a6a590f");
    expect(windows.checksumHref).toBe(checksumHref);

    expect(macos.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/santas-world-tour-1.0.0-macos-arm64.zip");
    expect(macos.sha256).toBe("b6c1df7b05c0aaca0322679d8fe58553286e226f61d92c960e7fe3ec0ecae9d3");
    expect(macos.checksumHref).toBe(checksumHref);

    expect(linux.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/santas-world-tour-1.0.0-linux-x64.tar.gz");
    expect(linux.sha256).toBe("f1df77ce8c1295ccdd1c3e8b21ad56e7c27a7e4323b57fb568a3a8e3e4eb3604");
    expect(linux.checksumHref).toBe(checksumHref);
  });

  test("rejects unverified, empty, or malformed manifests", () => {
    expect(parseWorldTourRelease(null)).toBeNull();
    expect(parseWorldTourRelease({
      repository: "orinks-games/santas-world-tour",
      tag: "v1.0.0",
      mediaVerified: false,
      downloads: [],
    })).toBeNull();
    expect(parseWorldTourRelease({
      repository: "orinks-games/santas-world-tour",
      tag: "v1.0.0",
      mediaVerified: true,
      downloads: [{
        id: "linux",
        label: "Linux x64",
        format: "tar.gz",
        filename: "santas-world-tour-1.0.0-linux-x64.exe",
        bytes: 100,
        sha256: "f1df77ce8c1295ccdd1c3e8b21ad56e7c27a7e4323b57fb568a3a8e3e4eb3604",
        checksumFile: "SHA256SUMS.txt",
        note: "Note.",
      }],
    })).toBeNull();
  });
});
