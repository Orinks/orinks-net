import manifest from "@/data/santas-world-tour-release.json";

export const worldTour = {
  href: "/santas-world-tour",
  title: "Santa’s World Tour",
  summary: "Deliver Christmas presents on a flying motorbike in a free single-player adventure for Windows.",
};

export const worldTourMedia = {
  gameplay: "/santas-world-tour-media/Around-the-world-in-game.mp3",
  trailer: "/santas-world-tour-media/World-Tour-trailer.mp4",
  trailerAudio: "/santas-world-tour-media/World-Tour-trailer.mp3",
  trailerTranscript: "/santas-world-tour-media/World-Tour-trailer-transcript.txt",
};

type ReleaseInput = {
  repository?: string;
  tag?: string;
  filename?: string;
  bytes?: number;
  sha256?: string;
  mediaVerified?: boolean;
};

// Fill the manifest only after checking the exact asset while signed out,
// matching its byte count and checksum, and verifying the four media files.
export function parseWorldTourRelease(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { repository, tag, filename, bytes, sha256, mediaVerified } = input as ReleaseInput;
  if (typeof repository !== "string" || !/^orinks-games\/[a-z0-9][a-z0-9-]*$/i.test(repository)
    || repository.toLowerCase() === "orinks-games/santas-midnight-ride"
    || typeof tag !== "string" || !/^v?1\.0\.0$/.test(tag)
    || typeof filename !== "string" || !/^[a-z0-9][a-z0-9._-]*\.zip$/i.test(filename)
    || typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes <= 0
    || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256)
    || mediaVerified !== true) return null;

  const releases = `https://github.com/${repository}/releases`;
  return {
    href: `${releases}/download/${tag}/${filename}`,
    releaseHref: `${releases}/tag/${tag}`,
    size: `${new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(bytes / 1024 ** 2)} MiB`,
    sha256,
  };
}

export const worldTourRelease = parseWorldTourRelease(manifest);
