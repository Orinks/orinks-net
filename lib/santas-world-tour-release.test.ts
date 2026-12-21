import { describe, expect, test } from "vitest";
import { parseWorldTourRelease, worldTourRelease } from "./santas-world-tour-release";

describe("santas-world-tour release manifest", () => {
  test("parses the verified Windows, macOS, and Linux v1.0.0 downloads", () => {
    expect(worldTourRelease).not.toBeNull();
    expect(worldTourRelease?.version).toBe("1.0.0");
    expect(worldTourRelease?.releaseHref).toBe("https://github.com/orinks-games/santas-world-tour/releases/tag/v1.0.0");
    expect(worldTourRelease?.downloads.map((d) => d.id)).toEqual(["windows", "macos", "linux"]);

    const [windows, macos, linux] = worldTourRelease!.downloads;
    expect(windows.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/christmas-ride-1.0.0-windows-x64.zip");
    expect(windows.checksumHref).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/SHA256SUMS.txt");

    expect(macos.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/christmas-ride-1.0.0-macos-arm64.zip");
    expect(macos.sha256).toBe("201de676f78926718d8708bb5f333ecf77534bd6773a665209d60fe2dc3f20f5");
    expect(macos.checksumHref).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/SHA256SUMS-macos.txt");

    expect(linux.href).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/christmas-ride-1.0.0-linux-x64.tar.gz");
    expect(linux.sha256).toBe("27b1c313bb4311aebd659c178ac1cdd343ef4c4f0619f9bf100f86bbd4e0a8bb");
    expect(linux.checksumHref).toBe("https://github.com/orinks-games/santas-world-tour/releases/download/v1.0.0/SHA256SUMS-linux.txt");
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
        filename: "christmas-ride-1.0.0-linux-x64.exe",
        bytes: 100,
        sha256: "27b1c313bb4311aebd659c178ac1cdd343ef4c4f0619f9bf100f86bbd4e0a8bb",
        checksumFile: "SHA256SUMS-linux.txt",
        note: "Note.",
      }],
    })).toBeNull();
  });
});
