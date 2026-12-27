import freightFateBackup from "@/data/freight-fate-release-fallback.json";
import downloadsText from "@/messages/en/downloads.json";
import { unstable_cache } from "next/cache";

export type GitHubAsset = {
  name: string;
  browser_download_url: string;
  download_count: number;
};

export type GitHubRelease = {
  tag_name: string;
  name: string | null;
  body: string | null;
  body_html?: string | null;
  html_url: string;
  published_at: string | null;
  prerelease: boolean;
  draft?: boolean;
  assets: GitHubAsset[];
};

export type GitHubCommit = {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name: string | null;
      date: string | null;
    } | null;
  };
};

export type GitHubActivityItem = {
  title: string;
  description: string;
  href: string;
  source: string;
  publishedAt: string;
  kind: "release" | "commit";
};

const githubHeaders = (accept = "application/vnd.github+json") => {
  const headers: Record<string, string> = {
    Accept: accept,
    // GitHub refuses requests without a User-Agent (403). Node's fetch adds
    // one on its own; the Workers runtime does not.
    "User-Agent": "orinks.net",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
};

// Repositories that live under another account. PortkeyDrop was handed to a
// new maintainer and Freight Fate moved to the orinks-games organization;
// everything else is still under Orinks.
const repoOwners: Record<string, string> = {
  PortkeyDrop: "Nick6489",
  "Freight-Fate": "orinks-games",
  "freight-fate-dispatch": "orinks-games",
  wickets: "orinks-games",
};

export function repoSlug(repo: string) {
  return `${repoOwners[repo] ?? "Orinks"}/${repo}`;
}

export const githubReleasesCacheTag = "github-releases";

// Other products and the activity feed reuse release lookups. Freight Fate's
// downloads page checks GitHub directly even when no notification was sent.
export const GITHUB_RELEASES_REVALIDATE_SECONDS = 600;

// After GitHub refuses or fails a lookup, this instance waits this long before
// asking about the same thing again. Without it, an unauthenticated burst that
// earned a rate-limit 403 was retried on every render, and every retry was
// refused too -- costing CPU and keeping the limit tripped.
export const GITHUB_FAILURE_BACKOFF_MS = 5 * 60_000;

const failedUntil = new Map<string, number>();
const lastGood = new Map<string, unknown>();

/** Run a GitHub lookup, answering with the last good result while it fails.
 *
 * A failure hands back the most recent answer this instance had for the same
 * key, so a page keeps its download links through a GitHub outage instead of
 * losing them. With nothing to fall back on it throws, which leaves the Data
 * Cache's own stale entry in place. Live downloads only back off on a rate
 * limit so a transient network error never starts a five-minute wait.
 */
export async function withGitHubFallback<T>(
  key: string,
  load: () => Promise<T>,
  now = Date.now(),
  retryDelay = () => GITHUB_FAILURE_BACKOFF_MS,
): Promise<T> {
  const blockedUntil = failedUntil.get(key);
  if (blockedUntil !== undefined && now < blockedUntil) {
    if (lastGood.has(key)) {
      return lastGood.get(key) as T;
    }
    throw new Error(`GitHub lookup ${key} is waiting out a recent failure`);
  }

  try {
    const value = await load();
    failedUntil.delete(key);
    lastGood.set(key, value);
    return value;
  } catch (error) {
    const delay = retryDelay();
    if (delay > 0) failedUntil.set(key, now + delay);
    if (lastGood.has(key)) {
      console.warn(`GitHub lookup ${key} failed; serving the last good answer`, error);
      return lastGood.get(key) as T;
    }
    throw error;
  }
}

/** Test hook: forget every remembered answer and backoff. */
export function resetGitHubFallbackForTests() {
  failedUntil.clear();
  lastGood.clear();
}

// Keep the validator with the exact answer it describes. On a healthy visit
// only GitHub can say the previous response is still current (HTTP 304).
async function releaseFeed<T>(repo: string, path: string, read: (response: Response) => Promise<T>) {
  const url = `https://api.github.com/repos/${repoSlug(repo)}/releases${path}`;
  const previous = lastGood.get(url) as { etag: string | null; data: T } | undefined;
  const live = repo === "Freight-Fate";
  let delay = live ? 0 : GITHUB_FAILURE_BACKOFF_MS;
  const result = await withGitHubFallback(url, async () => {
    // Include GitHub's rendered release notes to avoid extra Markdown requests.
    const headers = githubHeaders(live ? "application/vnd.github.full+json" : undefined);
    if (previous?.etag) headers["If-None-Match"] = previous.etag;
    const response = await fetch(url, { headers, cache: "no-store" });
    if (response.status === 304 && previous?.etag) return previous;
    if (live && (response.status === 403 || response.status === 429)) {
      const retry = Number(response.headers.get("retry-after")) * 1000;
      const reset = response.headers.get("x-ratelimit-remaining") === "0"
        ? Number(response.headers.get("x-ratelimit-reset")) * 1000 - Date.now()
        : 0;
      delay = Math.max(retry, reset, 0) || 60_000;
    }
    return { etag: response.headers.get("etag"), data: await read(response) };
  }, Date.now(), () => delay);
  return result.data;
}

const releasePageSize = 20;
function loadReleases(repo: string, page = 1) {
  const query = `?per_page=${releasePageSize}${page === 1 ? "" : `&page=${page}`}`;
  return releaseFeed<GitHubRelease[]>(repo, query, async (response) => {
    if (!response.ok) {
      throw new Error(`GitHub releases request failed for ${repo}: ${response.status}`);
    }

    return response.json() as Promise<GitHubRelease[]>;
  });
}

const getCachedReleases = unstable_cache(
  loadReleases,
  [githubReleasesCacheTag],
  { revalidate: GITHUB_RELEASES_REVALIDATE_SECONDS, tags: [githubReleasesCacheTag] },
);

function loadLatestStable(repo: string) {
  return releaseFeed<GitHubRelease | null>(repo, "/latest", async (response) => {
    // A long run of snapshots can push stable off the first page of releases.
    // The dedicated latest endpoint still finds it.
    //
    // A repo that has only ever published prereleases has no latest release,
    // and that is a 404 rather than an error worth failing the page over.
    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`GitHub latest release request failed for ${repo}: ${response.status}`);
    }

    return response.json() as Promise<GitHubRelease>;
  });
}

const getCachedLatestStable = unstable_cache(
  loadLatestStable,
  [githubReleasesCacheTag],
  { revalidate: GITHUB_RELEASES_REVALIDATE_SECONDS, tags: [githubReleasesCacheTag] },
);

export const githubRenderedMarkdownCacheTag = "github-rendered-markdown";

const getCachedRenderedMarkdown = unstable_cache(
  async (body: string, repo: string) => {
    const response = await fetch("https://api.github.com/markdown", {
      method: "POST",
      headers: {
        ...githubHeaders("text/html"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: body,
        mode: "gfm",
        context: repoSlug(repo),
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      // Throw rather than return null. unstable_cache stores whatever this
      // resolves to, so returning null here pinned a failed render -- and the
      // raw-markdown fallback with it -- for a full day. Throwing leaves the
      // cache empty so the next request retries.
      throw new Error(`GitHub markdown request failed for ${repo}: ${response.status}`);
    }

    return response.text();
  },
  [githubRenderedMarkdownCacheTag],
  { revalidate: 86_400, tags: [githubRenderedMarkdownCacheTag] },
);

export async function renderMarkdown(body: string | null, repo: string) {
  if (!body?.trim()) {
    return null;
  }

  try {
    return await getCachedRenderedMarkdown(body, repo);
  } catch (error) {
    // Degrade to the "read them on GitHub" fallback for this request only.
    console.error("Unable to render release notes markdown", error);
    return null;
  }
}

export async function getReleases(repo: string): Promise<GitHubRelease[]> {
  return getCachedReleases(repo);
}

export async function getLatestStableRelease(repo: string): Promise<GitHubRelease | null> {
  return getCachedLatestStable(repo);
}

export async function getRecentReleaseActivity(repo: string): Promise<GitHubActivityItem[]> {
  const releases = await getReleases(repo);

  return releases.slice(0, 3).flatMap((release) => {
    if (!release.published_at) {
      return [];
    }

    return [
      {
        title: releaseTitle(release),
        description: release.prerelease
          ? `Prerelease published for ${repo}.`
          : `Stable release published for ${repo}.`,
        href: release.html_url,
        source: `GitHub: ${repo}`,
        publishedAt: release.published_at,
        kind: "release" as const,
      },
    ];
  });
}

const ignoredCommitPrefixes = ["chore:", "ci:", "style:"];

function commitTitle(message: string) {
  return message.split("\n")[0]?.trim() || "Repository update";
}

function isMeaningfulCommit(message: string) {
  const title = commitTitle(message).toLowerCase();

  return (
    !ignoredCommitPrefixes.some((prefix) => title.startsWith(prefix)) &&
    !/^(chore|ci|style)\([^)]+\):/.test(title)
  );
}

async function getBranchCommits(repo: string, branch: string) {
  const response = await fetch(`https://api.github.com/repos/${repoSlug(repo)}/commits?sha=${branch}&per_page=10`, {
    headers: githubHeaders(),
    next: { revalidate: 1800 },
  });

  if (!response.ok) {
    throw new Error(`GitHub commits request failed for ${repo}/${branch}: ${response.status}`);
  }

  return ((await response.json()) as GitHubCommit[]).map((commit) => ({ branch, commit }));
}

export async function getRecentCommitActivity(repo: string): Promise<GitHubActivityItem[]> {
  const branchResults = await Promise.allSettled(["main", "dev"].map((branch) => getBranchCommits(repo, branch)));
  const seenShas = new Set<string>();
  const commits = branchResults.flatMap((result) => (result.status === "fulfilled" ? result.value : []));

  return commits
    .filter(({ commit }) => {
      if (seenShas.has(commit.sha)) {
        return false;
      }

      seenShas.add(commit.sha);
      return commit.commit.author?.date && isMeaningfulCommit(commit.commit.message);
    })
    .sort(
      (a, b) =>
        new Date(b.commit.commit.author?.date ?? "").getTime() -
        new Date(a.commit.commit.author?.date ?? "").getTime(),
    )
    .slice(0, 2)
    .map(({ branch, commit }) => ({
      title: commitTitle(commit.commit.message),
      description: `${branch} branch update in ${repo}.`,
      href: commit.html_url,
      source: `GitHub: ${repo}`,
      publishedAt: commit.commit.author?.date ?? "",
      kind: "commit" as const,
    }));
}

/** Drop the snapshot boilerplate the game's release tool puts above the notes.
 *
 * Every Freight Fate snapshot body opens with the same "Preview snapshot for
 * players..." paragraph and a "Changes since the previous snapshot" (or
 * "Changes in this snapshot") heading before the first real section. On
 * GitHub that framing earns its place; on the downloads page the notes
 * already sit under a "Release notes" disclosure inside the build's own
 * heading, so the page should open on the first section instead. A body
 * that does not start with that framing is returned untouched.
 */
export function stripSnapshotPreamble(body: string | null) {
  if (!body) {
    return body;
  }
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let index = 0;
  const skipBlank = () => {
    while (index < lines.length && !lines[index].trim()) {
      index += 1;
    }
  };
  skipBlank();
  if (!/^Preview snapshot for players/i.test(lines[index] ?? "")) {
    return body;
  }
  while (index < lines.length && lines[index].trim()) {
    index += 1;
  }
  skipBlank();
  if (/^#{1,6}\s+Changes (since the previous|in this) snapshot\s*$/i.test(lines[index] ?? "")) {
    index += 1;
  }
  return lines.slice(index).join("\n").trim();
}

/** A snapshot whose notes say only "No user-facing changes" plays the same as
 * the build before it, so the downloads page has nothing to offer in it. The
 * nightly publishes one even when the day's commits were CI or tests alone.
 */
export function hasNoUserFacingChanges(body: string | null) {
  const notes = stripSnapshotPreamble(body) ?? "";
  return /^[-*]?\s*No user-facing changes\.?$/i.test(notes.trim());
}

const isStable = (release: GitHubRelease) =>
  !release.draft && !release.prerelease && !release.tag_name.toLowerCase().startsWith("nightly");

/** Freight Fate tags both channels as prereleases. The title can change. */
export function freightFateChannel(tag: string) {
  if (/^alpha-/i.test(tag)) return "alpha";
  if (/^\d+(?:\.\d+)+-tester-/i.test(tag)) return "beta";
}

async function freightFateSnapshots(firstPage: GitHubRelease[], stablePublished: number | null) {
  const newest = new Map<"beta" | "alpha", GitHubRelease>();
  let page = firstPage;
  // Usually both are on page one. A run of builds on one channel can push the
  // other off that page. Stop at stable and bound the work on a single visit.
  for (let number = 1; ; number++) {
    for (const release of page) {
      if (!release.prerelease || release.draft || !release.published_at) continue;
      const channel = freightFateChannel(release.tag_name);
      if (!channel || hasNoUserFacingChanges(release.body)) continue;
      const published = Date.parse(release.published_at);
      const current = newest.get(channel)?.published_at;
      if (published > (stablePublished ?? 0) && (!current || published > Date.parse(current))) {
        newest.set(channel, release);
      }
    }
    const reachedStable = page.some(
      (release) => release.published_at && Date.parse(release.published_at) <= (stablePublished ?? 0),
    );
    if (newest.size === 2 || reachedStable || page.length < releasePageSize || number >= 5) break;
    try {
      page = await loadReleases("Freight-Fate", number + 1);
    } catch (error) {
      // A failed older page should never hide the downloads we already have.
      console.warn("Could not load older Freight Fate releases", error);
      break;
    }
  }
  return [newest.get("beta"), newest.get("alpha")].filter((r): r is GitHubRelease => Boolean(r));
}

// Only consult the deployment copy when the corresponding live request
// failed and this Worker has never received a successful answer for it.
async function freightFateReleases() {
  const [page, latest] = await Promise.allSettled([
    loadReleases("Freight-Fate"),
    loadLatestStable("Freight-Fate"),
  ]);
  const backup: GitHubRelease[] = freightFateBackup;
  const releases = page.status === "fulfilled" ? page.value : backup;
  const stable = latest.status === "fulfilled" ? latest.value : releases.find(isStable) ?? backup.find(isStable);
  if (page.status === "rejected" && !releases.length && !stable) throw page.reason;
  return [releases, stable] as const;
}

export async function getReleaseGroups(repo: string) {
  const live = repo === "Freight-Fate";
  const [releases, latestStable] = live
    ? await freightFateReleases()
    : await Promise.all([getReleases(repo), getLatestStableRelease(repo)]);
  // The scan stays as a fallback: an old `nightly-*` tag published as a full
  // release would come back from the latest endpoint, and it is not what the
  // downloads page means by stable.
  const stable =
    latestStable && isStable(latestStable) ? latestStable : releases.find(isStable);
  // Keep a single snapshot for other products. Freight Fate publishes two
  // independent channels, each with its own downloads and release notes.
  const stablePublished = stable?.published_at ? Date.parse(stable.published_at) : null;
  const nightlies = live
    ? await freightFateSnapshots(releases, stablePublished)
    : releases
        .filter((release) => !release.draft && !isStable(release))
        .filter(
          (release) =>
            stablePublished === null ||
            (release.published_at !== null && Date.parse(release.published_at) > stablePublished),
        )
        .filter((release) => !hasNoUserFacingChanges(release.body))
        .slice(0, 1);

  const releasesWithRenderedNotes = await Promise.all(
    [stable, ...nightlies].filter((release): release is GitHubRelease => Boolean(release)).map(
      async (release) => {
        const body = stripSnapshotPreamble(release.body);
        const html = live && body === release.body ? release.body_html : null;
        return { ...release, body_html: html || await renderMarkdown(body, repo) };
      },
    ),
  );
  const renderedNotesByTag = new Map(
    releasesWithRenderedNotes.map((release) => [release.tag_name, release.body_html]),
  );

  return {
    stable: stable
      ? {
          ...stable,
          body_html: renderedNotesByTag.get(stable.tag_name) ?? null,
        }
      : undefined,
    nightlies: nightlies.map((release) => ({
      ...release,
      body_html: renderedNotesByTag.get(release.tag_name) ?? null,
    })),
  };
}

export function formatDate(date: string | null) {
  if (!date) {
    return "Unknown date";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function releaseTitle(release: GitHubRelease) {
  return release.name?.trim() || release.tag_name;
}

export function selectedDownloadAssets(assets: GitHubAsset[]) {
  return assets.filter((asset) => /\.(apk|exe|msi|zip|dmg|pkg|appimage|deb|rpm|tar\.gz|tgz)$/i.test(asset.name));
}

// Freight Fate releases carry the Apple Silicon zip twice: once as
// `-macos-arm64.zip` and once, byte for byte, as `-macos.zip`, the name its
// in-game updaters look for. Two macOS links for one app read as a choice the
// player has to make, so the page lists only the arm64 one. The release's
// translation kit is for translators, not a copy of the game, so it is left
// out too.
//
// A Wicket's release also carries a copy of each platform's package built for
// each less steady update channel (`wickets-1.8.3-windows-x64-for-beta.zip`),
// which only the in-game updater downloads. Those are left out whenever the
// plain package is there, so each platform is listed once.
export function listedDownloadAssets(assets: GitHubAsset[]) {
  const names = new Set(assets.map((asset) => asset.name));

  return assets.filter(
    (asset) =>
      !/-translation-kit\.zip$/i.test(asset.name) &&
      !channelCopyOfListedAsset(asset.name, names) &&
      !(/-macos\.zip$/i.test(asset.name) && names.has(asset.name.replace(/-macos\.zip$/i, "-macos-arm64.zip"))),
  );
}

const CHANNEL_COPY = /-for-(?:alpha|beta)(\.(?:zip|tar\.gz))$/i;

function channelCopyOfListedAsset(name: string, names: Set<string>) {
  const match = CHANNEL_COPY.exec(name);
  return match !== null && names.has(name.slice(0, match.index) + match[1]);
}

export type DownloadAssetKind =
  | "androidApk"
  | "macosDiskImage"
  | "macosPackage"
  | "macosZip"
  | "linuxAppImage"
  | "linuxDeb"
  | "linuxRpm"
  | "macosTarball"
  | "linuxTarball"
  | "tarball"
  | "windowsPortable"
  | "windowsInstaller"
  | "windowsExe"
  | "linuxZip"
  | "windowsZip"
  | "zip";

/**
 * What kind of download a release asset is, and its architecture as the
 * label's suffix (" x64", " ARM64" or ""). The words for each kind are in
 * messages/<language>/downloads.json, under `asset.<kind>`. Null when the
 * file name says nothing the site knows; the label is then the file name.
 */
export function downloadAssetKind(assetName: string): { kind: DownloadAssetKind; architecture: string } | null {
  const normalized = assetName.toLowerCase();
  const architecture = normalized.includes("arm64")
    ? " ARM64"
    : normalized.includes("aarch64")
      ? " ARM64"
      : normalized.includes("x64") || normalized.includes("x86_64")
        ? " x64"
        : "";

  if (normalized.endsWith(".apk")) {
    return { kind: "androidApk", architecture };
  }

  if (normalized.endsWith(".dmg")) {
    return { kind: "macosDiskImage", architecture };
  }

  if (normalized.endsWith(".pkg")) {
    return { kind: "macosPackage", architecture };
  }

  if ((normalized.includes("macos") || normalized.includes("darwin")) && normalized.endsWith(".zip")) {
    return { kind: "macosZip", architecture };
  }

  if (normalized.endsWith(".appimage")) {
    return { kind: "linuxAppImage", architecture };
  }

  if (normalized.endsWith(".deb")) {
    return { kind: "linuxDeb", architecture };
  }

  if (normalized.endsWith(".rpm")) {
    return { kind: "linuxRpm", architecture };
  }

  if (
    (normalized.includes("macos") || normalized.includes("darwin")) &&
    (normalized.endsWith(".tar.gz") || normalized.endsWith(".tgz"))
  ) {
    return { kind: "macosTarball", architecture };
  }

  if (
    (normalized.includes("linux") || normalized.includes("ubuntu")) &&
    (normalized.endsWith(".tar.gz") || normalized.endsWith(".tgz"))
  ) {
    return { kind: "linuxTarball", architecture };
  }

  if (normalized.endsWith(".tar.gz") || normalized.endsWith(".tgz")) {
    return { kind: "tarball", architecture };
  }

  if (normalized.includes("portable")) {
    return { kind: "windowsPortable", architecture };
  }

  if (normalized.endsWith(".msi") || normalized.includes("setup")) {
    return { kind: "windowsInstaller", architecture };
  }

  if (normalized.endsWith(".exe")) {
    return { kind: "windowsExe", architecture };
  }

  if ((normalized.includes("linux") || normalized.includes("ubuntu")) && normalized.endsWith(".zip")) {
    return { kind: "linuxZip", architecture };
  }

  if ((normalized.includes("windows") || normalized.includes("win64") || normalized.includes("win32")) && normalized.endsWith(".zip")) {
    return { kind: "windowsZip", architecture };
  }

  if (normalized.endsWith(".zip")) {
    return { kind: "zip", architecture };
  }

  return null;
}

/** The English label of a release asset, such as "Windows installer x64". */
export function downloadAssetLabel(assetName: string) {
  const kind = downloadAssetKind(assetName);
  return kind ? downloadsText[`asset.${kind.kind}`].replace("{arch}", kind.architecture) : assetName;
}
