import manifest from "@/data/santas-world-tour-release.json";

export const worldTour = {
  href: "/santas-world-tour",
  title: "Santa’s World Tour",
  summary: "Deliver Christmas presents on a flying motorbike in a free single-player adventure for Windows, macOS, and Linux.",
};

export const worldTourMedia = {
  trailer: "/santas-world-tour-media/World-Tour-trailer.mp4",
  trailerAudio: "/santas-world-tour-media/World-Tour-trailer.mp3",
  trailerTranscript: "/santas-world-tour-media/World-Tour-trailer-transcript.txt",
};

type DownloadInput = {
  id?: string;
  label?: string;
  format?: string;
  filename?: string;
  bytes?: number;
  sha256?: string;
  checksumFile?: string;
  note?: string;
};

type ReleaseInput = {
  repository?: string;
  tag?: string;
  mediaVerified?: boolean;
  downloads?: unknown;
};

export type WorldTourDownload = {
  id: string;
  label: string;
  format: string;
  filename: string;
  href: string;
  size: string;
  sha256: string;
  checksumFile: string;
  checksumHref: string;
  note: string;
};

const ARCHIVE_PATTERN = /^[a-z0-9][a-z0-9._-]*\.(zip|tar\.gz)$/i;
const CHECKSUM_PATTERN = /^SHA256SUMS(?:-[a-z0-9._-]+)?\.txt$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

function formatMiB(bytes: number) {
  return `${new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(bytes / 1024 ** 2)} MiB`;
}

function parseDownload(input: unknown, baseDownloadUrl: string): WorldTourDownload | null {
  if (!input || typeof input !== "object") return null;
  const { id, label, format, filename, bytes, sha256, checksumFile, note } = input as DownloadInput;
  if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)
    || typeof label !== "string" || !label.trim()
    || typeof format !== "string" || !format.trim()
    || typeof filename !== "string" || !ARCHIVE_PATTERN.test(filename)
    || typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes <= 0
    || typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256)
    || typeof checksumFile !== "string" || !CHECKSUM_PATTERN.test(checksumFile)
    || typeof note !== "string" || !note.trim()) return null;

  return {
    id,
    label: label.trim(),
    format: format.trim(),
    filename,
    href: `${baseDownloadUrl}/${filename}`,
    size: formatMiB(bytes),
    sha256,
    checksumFile,
    checksumHref: `${baseDownloadUrl}/${checksumFile}`,
    note: note.trim(),
  };
}

// Fill the manifest only after checking each exact asset while signed out,
// matching its byte count and checksum, and verifying the media files.
export function parseWorldTourRelease(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { repository, tag, mediaVerified, downloads: rawDownloads } = input as ReleaseInput;
  if (repository !== "orinks-games/santas-world-tour"
    || typeof tag !== "string" || !/^v?1\.0\.0$/.test(tag)
    || mediaVerified !== true
    || !Array.isArray(rawDownloads) || rawDownloads.length === 0) return null;

  const releases = `https://github.com/${repository}/releases`;
  const baseDownloadUrl = `${releases}/download/${tag}`;
  const downloads: WorldTourDownload[] = [];
  const seenIds = new Set<string>();

  for (const item of rawDownloads) {
    const parsed = parseDownload(item, baseDownloadUrl);
    if (!parsed || seenIds.has(parsed.id)) return null;
    seenIds.add(parsed.id);
    downloads.push(parsed);
  }

  return {
    version: tag.replace(/^v/, ""),
    releaseHref: `${releases}/tag/${tag}`,
    downloads,
  };
}

export const worldTourRelease = parseWorldTourRelease(manifest);
