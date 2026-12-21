import {
  getRecentCommitActivity,
  getRecentReleaseActivity,
  type GitHubActivityItem,
} from "@/lib/github";
import { getRecentLastFmTracks, type LastFmTrackUpdate } from "@/lib/lastfm";
import { getRecentMastodonPosts, type MastodonPostUpdate } from "@/lib/mastodon";
import {
  getSpotifyPlaylistTrackUpdates,
  type SpotifyPlaylistTrackUpdate,
} from "@/lib/spotify";

export type UpdateItem = (
  | GitHubActivityItem
  | LastFmTrackUpdate
  | MastodonPostUpdate
  | SpotifyPlaylistTrackUpdate
) & {
  kind: "release" | "commit" | "track" | "playlist-track" | "mastodon-post";
};

export type UpdateCategory = {
  id: "code" | "music" | "social";
  defaultOpen: boolean;
  items: UpdateItem[];
  /** The `home` message key of the line shown when the list is empty. */
  unavailableKey:
    | "updates.codeUnavailable"
    | "updates.spotifyUnavailable"
    | "updates.musicUnavailable"
    | "updates.musicNeedsLastFm"
    | "updates.mastodonUnavailable";
};

// PortkeyDrop is left out: it has a new maintainer, and this feed is Orinks' own activity.
const featuredRepos = ["AccessiWeather", "station-scout", "Freight-Fate", "saltwake", "Spectra"];

type RecentUpdateOptions = {
  includeCode?: boolean;
  includeLastFmTracks?: boolean;
  includeMastodon?: boolean;
  includeSpotifyPlaylists?: boolean;
};

function sortByNewest(items: UpdateItem[]) {
  return [...items].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
}

async function getCodeItems() {
  const repoResults = await Promise.allSettled(
    featuredRepos.flatMap((repo) => [getRecentReleaseActivity(repo), getRecentCommitActivity(repo)]),
  );

  return repoResults.flatMap((result) => (result.status === "fulfilled" ? result.value : []));
}

async function getMusicItems({
  includeLastFmTracks = true,
  includeSpotifyPlaylists = false,
}: RecentUpdateOptions = {}) {
  const playlistTracks = includeSpotifyPlaylists ? await getSpotifyPlaylistTrackUpdates() : [];
  if (!includeLastFmTracks) {
    return playlistTracks;
  }

  try {
    const tracks = await getRecentLastFmTracks();
    return [...tracks, ...playlistTracks];
  } catch {
    return playlistTracks;
  }
}

async function getMastodonItems({ includeMastodon = true }: RecentUpdateOptions = {}) {
  if (!includeMastodon) {
    return [];
  }

  try {
    return await getRecentMastodonPosts();
  } catch {
    return [];
  }
}

export async function getRecentUpdateCategories({
  includeCode = true,
  includeLastFmTracks = true,
  includeMastodon = true,
  includeSpotifyPlaylists = false,
}: RecentUpdateOptions = {}): Promise<UpdateCategory[]> {
  const [codeItems, musicItems, mastodonItems] = await Promise.all([
    includeCode ? getCodeItems() : Promise.resolve([]),
    getMusicItems({ includeLastFmTracks, includeSpotifyPlaylists }),
    getMastodonItems({ includeMastodon }),
  ]);

  const categories: UpdateCategory[] = [];

  if (includeCode) {
    categories.push({
      id: "code",
      defaultOpen: false,
      items: sortByNewest(codeItems).slice(0, 5),
      unavailableKey: "updates.codeUnavailable",
    });
  }

  if (includeLastFmTracks || includeSpotifyPlaylists) {
    categories.push({
      id: "music",
      defaultOpen: includeSpotifyPlaylists && !includeCode,
      items: sortByNewest(musicItems).slice(0, includeSpotifyPlaylists ? 10 : 5),
      unavailableKey: includeSpotifyPlaylists
        ? "updates.spotifyUnavailable"
        : process.env.LASTFM_API_KEY && process.env.LASTFM_USERNAME
          ? "updates.musicUnavailable"
          : "updates.musicNeedsLastFm",
    });
  }

  if (includeMastodon) {
    categories.push({
      id: "social",
      defaultOpen: false,
      items: sortByNewest(mastodonItems).slice(0, 10),
      unavailableKey: "updates.mastodonUnavailable",
    });
  }

  return categories;
}
