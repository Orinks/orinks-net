import common from "@/messages/en/common.json";
import dispatchText from "@/messages/en/dispatch.json";
import freightFateText from "@/messages/en/freight-fate.json";
import gamesText from "@/messages/en/games.json";
import projectText from "@/messages/en/projects.json";
import saltwakeText from "@/messages/en/saltwake.json";

// English text that a translated page also shows lives in messages/en/, and
// is read from there, so both versions share one source.

export const site = {
  name: "Josh's Domain",
  description: common["site.description"],
  url: "https://orinks.net",
};

const navItem = (href: string, key: keyof typeof common) => ({ href, key, label: common[key] });

export const navItems = [
  navItem("/", "nav.home"),
  navItem("/whats-new", "nav.whatsNew"),
  navItem("/about", "nav.about"),
  navItem("/contact", "nav.contact"),
  navItem("/playlists", "nav.playlists"),
  navItem("/projects", "nav.projects"),
  navItem("/games", "nav.games"),
  navItem("/game-mods", "nav.gameMods"),
];

export const projectNav = [
  { href: "/accessiweather", label: "AccessiWeather" },
  { href: "/portkeydrop", label: "PortkeyDrop" },
  { href: "/station-scout", label: "Station Scout" },
  { href: "/accessiclock", label: "AccessiClock" },
  { href: "/spectra", label: "Spectra" },
];

export const gameModNav = [{ href: "/eurofly-enhanced-mod", label: "Eurofly Enhanced Mod" }];

export const gamesNav = [
  { href: "/games/space-colony-defense/index.html", label: "Space Colony Defense" },
  { href: "/freight-fate", label: "Freight Fate" },
  { href: "/freight-fate-dispatch", label: "Freight Fate: Dispatch" },
  { href: "/midnight-signal", label: "The Midnight Signal" },
  { href: "/saltwake", label: "Saltwake" },
  { href: "/wickets", label: "Wicket's" },
];

export const socialLinks = [
  { href: "http://youtube.com/@orin8722", label: "YouTube" },
  { href: "https://twitch.tv/orinks1", label: "Twitch" },
  { href: "https://storiesonline.net/a/orinks", label: "StoriesOnline" },
  { href: "https://x.com/orinks33", label: "X" },
  { href: "https://facebook.com/orinks", label: "Facebook" },
  { href: "https://github.com/Orinks", label: "GitHub" },
];

export type ProjectPage = {
  href: string;
  title: string;
  tagline: string;
  summary: string;
  status?: string;
  audience?: string;
  features?: string[];
  /** `key` names the label in the page's message namespace, for translated pages. */
  links: { href: string; label: string; key?: string }[];
  downloadsHref?: string;
  manualHref?: string;
  maintainerNote?: string;
};

export type GameSummary = {
  href: string;
  title: string;
  summary: string;
  /** The summary's key in `summaryNamespace`, for translated pages. */
  summaryKey: string;
  summaryNamespace: "games" | "freight-fate" | "dispatch" | "saltwake";
  /** True for a game played on its card's page, in English (the Games page says so). */
  playedInEnglish?: boolean;
  primaryHref: string;
  primaryLabel: string;
  /** The button's text in the games namespace: "Downloads: {game}". */
  primaryKey: "card.play" | "card.preview" | "card.downloads";
  links: { href: string; label: string; key?: string }[];
};

export const freightFate: ProjectPage = {
  href: "/freight-fate",
  title: "Freight Fate",
  tagline: freightFateText.tagline,
  summary: freightFateText.summary,
  downloadsHref: "/freight-fate/downloads",
  manualHref: "/freight-fate/user-manual",
  links: [
    { href: "/freight-fate/carriers", label: freightFateText["links.carriers"], key: "links.carriers" },
    { href: "/freight-fate/suggest-a-station", label: freightFateText["links.suggestStation"], key: "links.suggestStation" },
    { href: "https://github.com/orinks-games/Freight-Fate", label: freightFateText["links.github"], key: "links.github" },
    { href: "https://github.com/orinks-games/Freight-Fate/issues", label: freightFateText["links.issues"], key: "links.issues" },
  ],
};

export const freightFateDispatch: ProjectPage = {
  href: "/freight-fate-dispatch",
  title: "Freight Fate: Dispatch",
  tagline: dispatchText.tagline,
  summary: dispatchText.summary,
  downloadsHref: "/freight-fate-dispatch/downloads",
  links: [
    { href: "/freight-fate", label: dispatchText["links.freightFate"], key: "links.freightFate" },
    { href: "https://github.com/orinks-games/freight-fate-dispatch", label: dispatchText["links.github"], key: "links.github" },
    { href: "https://github.com/orinks-games/freight-fate-dispatch/issues", label: dispatchText["links.issues"], key: "links.issues" },
  ],
};

export const saltwake: ProjectPage = {
  href: "/saltwake",
  title: "Saltwake",
  tagline: saltwakeText.tagline,
  summary: saltwakeText.summary,
  status: saltwakeText.status,
  features: [1, 2, 3, 4, 5, 6].map((n) => saltwakeText[`features.${n}` as keyof typeof saltwakeText]),
  downloadsHref: "/saltwake/downloads",
  links: [
    { href: "https://github.com/Orinks/saltwake", label: saltwakeText["links.github"], key: "links.github" },
    { href: "https://github.com/Orinks/saltwake/issues", label: saltwakeText["links.issues"], key: "links.issues" },
  ],
};


export const gameSummaries: GameSummary[] = [
  {
    href: "/midnight-signal",
    title: "The Midnight Signal",
    summary: gamesText["midnightSignal.summary"],
    summaryKey: "midnightSignal.summary",
    summaryNamespace: "games",
    playedInEnglish: true,
    primaryHref: "/midnight-signal",
    primaryLabel: "Play now",
    primaryKey: "card.play",
    links: [],
  },
  {
    href: "/games/space-colony-defense/index.html",
    title: "Space Colony Defense",
    summary: gamesText["spaceColony.summary"],
    summaryKey: "spaceColony.summary",
    summaryNamespace: "games",
    playedInEnglish: true,
    primaryHref: "/games/space-colony-defense/game.html",
    primaryLabel: "Play preview",
    primaryKey: "card.preview",
    links: [
      { href: "https://github.com/Orinks/space-colony-syngen", label: gamesText["spaceColony.links.prototype"], key: "spaceColony.links.prototype" },
      { href: "https://github.com/Orinks/space-colony-defense", label: gamesText["spaceColony.links.original"], key: "spaceColony.links.original" },
      { href: "https://github.com/nicross/syngen", label: gamesText["spaceColony.links.syngen"], key: "spaceColony.links.syngen" },
    ],
  },
  {
    href: freightFate.href,
    title: freightFate.title,
    summary: freightFate.summary,
    summaryKey: "summary",
    summaryNamespace: "freight-fate",
    primaryHref: freightFate.downloadsHref!,
    primaryLabel: "Downloads",
    primaryKey: "card.downloads",
    links: freightFate.links,
  },
  {
    href: freightFateDispatch.href,
    title: freightFateDispatch.title,
    summary: freightFateDispatch.summary,
    summaryKey: "summary",
    summaryNamespace: "dispatch",
    primaryHref: freightFateDispatch.downloadsHref!,
    primaryLabel: "Downloads",
    primaryKey: "card.downloads",
    links: freightFateDispatch.links.filter((link) => link.href.startsWith("https://")),
  },
  {
    href: saltwake.href,
    title: saltwake.title,
    summary: saltwake.summary,
    summaryKey: "summary",
    summaryNamespace: "saltwake",
    primaryHref: saltwake.downloadsHref!,
    primaryLabel: "Downloads",
    primaryKey: "card.downloads",
    links: saltwake.links,
  },
];

export const portkeyDropMaintainerNote =
  "PortkeyDrop was started by Orinks and is now maintained by Nick6489, who leads its development on GitHub.";

export const projectSummaries: ProjectPage[] = [
  {
    href: "/accessiweather",
    title: "AccessiWeather",
    tagline: projectText["accessiweather.tagline"],
    summary:
      "AccessiWeather brings forecasts, alerts, and detailed weather data into one open-source desktop app for Windows, macOS, and Linux. Everything lives in clearly separated sections, so you can jump straight to what you need.",
    status: "Stable releases and nightly builds are available.",
    features: [
      "Current conditions, daily and hourly forecasts, and severe weather alerts, organized into focused sections that don't get in your way.",
      "US and international coverage from the National Weather Service, Open-Meteo, and Pirate Weather, with an Automatic mode that fuses the best sources for your region.",
      "For weather enthusiasts: air quality, UV index, aviation weather, weather history, marine forecasts, NOAA Weather Radio, and Forecaster Notes for full NWS text products.",
      "Optional AI explanations and a Weather Assistant chat through OpenRouter, for when a forecast needs to be put in plain language.",
      "Desktop notifications with optional sound packs, plus minute-by-minute precipitation timelines and adaptive rain alerts.",
    ],
    downloadsHref: "/accessiweather/downloads",
    manualHref: "/accessiweather/user-manual",
    links: [
      { href: "https://github.com/Orinks/AccessiWeather", label: "GitHub repository" },
      { href: "https://github.com/Orinks/AccessiWeather/issues", label: "Report an issue" },
    ],
  },
  {
    href: "/portkeydrop",
    title: "PortkeyDrop",
    tagline: projectText["portkeydrop.tagline"],
    summary:
      "PortkeyDrop is a desktop client for SFTP, FTP, FTPS, and WebDAV. Connect to your servers, move files, and track every transfer.",
    status: "Stable releases and nightly builds are available.",
    maintainerNote: portkeyDropMaintainerNote,
    features: [
      "One client for SFTP, FTP, FTPS, and WebDAV, so there's no juggling separate apps.",
      "Dual-pane layout for local and remote files.",
      "Quick Connect and Site Manager keep your saved servers a keystroke away.",
      "Connection passwords are stored in your system's secure keyring, never written to disk in plaintext.",
      "Transfer progress, queue, and errors are shown as plain, readable status text, so you always know where things stand.",
    ],
    downloadsHref: "/portkeydrop/downloads",
    links: [
      { href: "https://github.com/Nick6489/PortkeyDrop", label: "GitHub repository" },
      { href: "https://github.com/Nick6489/PortkeyDrop/issues", label: "Report an issue" },
    ],
  },
  {
    href: "/station-scout",
    title: "Station Scout",
    tagline: projectText["station-scout.tagline"],
    summary:
      'Ever caught a song on an internet radio station and thought "what was that?" By the time you have reached for Shazam, the song is over. Station Scout is an internet radio player that catches every song so you do not have to. Find stations through Radio Browser, paste in a direct URL, or tune into your regulars.',
    status: "Station Scout v1.0.0 is available for Windows, macOS, and Linux.",
    audience:
      "When you want a session logged, turn tracking on. When the session ends, choose whether to save it locally or turn it into a Spotify playlist. For the shows you actually plan around, set timers per station or per show. Tracking starts and stops on its own, so you can capture a favorite internet DJ's set without watching the clock.",
    features: [
      "Browse thousands of stations through Radio Browser, or paste a direct stream URL to play anything.",
      "Tracking is off by default, turn it on whenever you want a listening session logged.",
      "At the end of a tracked session, choose to save it locally or turn it into a Spotify playlist.",
      "Scrobbles to Last.fm in real time when you want it to.",
      "Per-station and per-show timers that start and stop tracking automatically, so you can capture a specific DJ's set.",
    ],
    downloadsHref: "/station-scout/downloads",
    links: [
      { href: "https://github.com/Orinks/station-scout", label: "GitHub repository" },
      { href: "https://github.com/Orinks/station-scout/issues", label: "Report an issue" },
    ],
  },
  {
    href: "/accessiclock",
    title: "AccessiClock",
    tagline: projectText["accessiclock.tagline"],
    summary: "AccessiClock is a planned Windows desktop clock that is in development.",
    status: "In development.",
    audience: "Planned for Windows desktop users.",
    features: [
            "Downloads will be added after the first public build is ready.",
    ],
    downloadsHref: "/accessiclock/downloads",
    links: [{ href: "https://github.com/Orinks", label: "Orinks on GitHub" }],
  },
  {
    href: "/spectra",
    title: "Spectra",
    tagline: projectText["spectra.tagline"],
    summary:
      "Open an OpenAPI 3 or Swagger 2 spec from a file or URL, browse its endpoints by tag, and send requests from the keyboard.",
    status: "Available for Windows as a portable ZIP.",
    audience:
      "Built for developers who need to inspect OpenAPI descriptions, endpoints, and request details without fighting a visual-only docs UI.",
    features: [
      "OpenAPI navigation shaped around headings, lists, and predictable keyboard movement.",
      "REST request workflows that keep response details readable.",
      "A base URL filled in from the spec's servers, so each request only needs its path.",
    ],
    downloadsHref: "/spectra/downloads",
    links: [{ href: "https://github.com/Orinks/spectra", label: "GitHub repository" }],
  },
];

export function getProject(href: string) {
  return projectSummaries.find((project) => project.href === href);
}

export function getGame(href: string) {
  if (href === freightFate.href) return freightFate;
  if (href === freightFateDispatch.href) return freightFateDispatch;
  if (href === saltwake.href) return saltwake;
  return undefined;
}
