import pageText from "@/messages/en/site-pages.json";

// Descriptions live in messages/en/site-pages.json, keyed by playlist id,
// so the translated playlists page reads the same lines.
const playlistText = pageText as Record<`playlist.${string}`, string>;

export type Playlist = {
  title: string;
  description: string;
  id: string;
  featured?: boolean;
  embed?: boolean;
  includeInUpdates?: boolean;
  publishedAt: string;
};

export const playlists: Playlist[] = [
  {
    title: "Freightfate Trucker Songs",
    description: playlistText["playlist.3nDfYlTVy4D1jmxrQfelKS"],
    id: "3nDfYlTVy4D1jmxrQfelKS",
    featured: true,
    embed: false,
    includeInUpdates: true,
    publishedAt: "2026-07-31T00:00:00.000Z",
  },
  {
    title: "Underground Country",
    description: playlistText["playlist.0WcVpFqMZoLyXWsQRu1is5"],
    id: "0WcVpFqMZoLyXWsQRu1is5",
    featured: true,
    includeInUpdates: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "Musical Taste | The High School Years",
    description: playlistText["playlist.51EbaH9V4D4wdOANgUdrSA"],
    id: "51EbaH9V4D4wdOANgUdrSA",
    featured: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "College Years Top Tracks",
    description: playlistText["playlist.3BOXda0s6NOkJn7F3Hy8FJ"],
    id: "3BOXda0s6NOkJn7F3Hy8FJ",
    featured: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "LastFM Top Tracks: 12 Months",
    description: playlistText["playlist.4IaGadLelNoV74kraVC2fg"],
    id: "4IaGadLelNoV74kraVC2fg",
    featured: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "My Country Favorites",
    description: playlistText["playlist.04ZdQaaTb50pt8yI6gTKuB"],
    id: "04ZdQaaTb50pt8yI6gTKuB",
    featured: true,
    includeInUpdates: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "Variety Favorites",
    description: playlistText["playlist.0T4QH6Cb3FgvBnwyRAsReP"],
    id: "0T4QH6Cb3FgvBnwyRAsReP",
    featured: true,
    includeInUpdates: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "Favorite Covers",
    description: playlistText["playlist.5Q4oUBSzxuTBFEheV1V6lL"],
    id: "5Q4oUBSzxuTBFEheV1V6lL",
    featured: true,
    includeInUpdates: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "Role Reversal",
    description: playlistText["playlist.1Q2GN18r7TIGjvzlFdDVOx"],
    id: "1Q2GN18r7TIGjvzlFdDVOx",
    featured: true,
    includeInUpdates: true,
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "LastFM Weekly Track Chart",
    description: playlistText["playlist.31BThqfdbj6F6fYsfTMc9A"],
    id: "31BThqfdbj6F6fYsfTMc9A",
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "LastFM Top Tracks: 30 Days",
    description: playlistText["playlist.0b57pSlgQ07vgfOLFWYUw2"],
    id: "0b57pSlgQ07vgfOLFWYUw2",
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
  {
    title: "LastFM Top Tracks: 7 Days",
    description: playlistText["playlist.4ze8nETp2sFK08RTTpkYmp"],
    id: "4ze8nETp2sFK08RTTpkYmp",
    publishedAt: "2026-04-25T00:00:00.000Z",
  },
];

export const featuredPlaylists = playlists.filter((playlist) => playlist.featured);
export const updatePlaylists = playlists.filter((playlist) => playlist.includeInUpdates);
export const snapshotPlaylists = playlists.filter((playlist) => !playlist.featured);

export function playlistUrl(id: string) {
  return `https://open.spotify.com/playlist/${id}`;
}

export function embedUrl(id: string) {
  return `https://open.spotify.com/embed/playlist/${id}?utm_source=generator`;
}
