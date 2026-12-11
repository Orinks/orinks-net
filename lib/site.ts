import common from "@/messages/en/common.json";
import freightFateText from "@/messages/en/freight-fate.json";
import projectText from "@/messages/en/projects.json";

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
  primaryHref: string;
  primaryLabel: string;
  links: { href: string; label: string }[];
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
  tagline: "Run the desk at a trucking carrier. Every truck, every load, and every phone call is yours to handle.",
  summary:
    "Freight Fate: Dispatch is an audio management game for blind and visually impaired players, for Windows, macOS, and Linux. You run the desk at a new trucking carrier: decide who hauls what, keep your customers, keep your drivers, and keep the carrier out of the red.",
  downloadsHref: "/freight-fate-dispatch/downloads",
  links: [
    { href: "/freight-fate", label: "Freight Fate, the driving game" },
    { href: "https://github.com/orinks-games/freight-fate-dispatch", label: "GitHub repository" },
    { href: "https://github.com/orinks-games/freight-fate-dispatch/issues", label: "Report an issue" },
  ],
};

export const saltwake: ProjectPage = {
  href: "/saltwake",
  title: "Saltwake",
  tagline: "A watersports roguelite where the sea remembers.",
  summary:
    "Saltwake is an audio watersports roguelite for blind and visually impaired players, for Windows, macOS, and Linux. You wash up at Greywater Quay with no memory and a habit of not drowning, then set out on tides: runs across open water full of boat races, jet ski slaloms, free dives, storm crossings, fishing, and rescues. Every run deepens a novel-scale story about a drowned town, a lost ferry, and the debt the sea is waiting for you to settle.",
  status: "Stable releases and developer snapshots are available.",
  features: [
    "Six watersports contests driven by stereo-panned sound cues with spoken twins: racing, slalom, diving, storm runs, fishing, and rescue tows.",
    "A roguelite structure that never wastes a run: branching sea charts, per-run boons, four regions with bosses, and a wreck that banks half your salvage while the story keeps everything.",
    "A three-act mystery told across runs in over a hundred story scenes, with six characters whose arcs grow with your renown, your deeds, and your visits.",
    "An eighteen-track soundtrack and every sound effect synthesized from code, so the audio is reproducible from source.",
    "Meta progression: renown levels that open deeper water, six vessels, permanent gear, and post-victory difficulty marks.",
    "Portable by design: saves live in the game's own folder. Unzip and run, no installer.",
  ],
  downloadsHref: "/saltwake/downloads",
  links: [
    { href: "https://github.com/Orinks/saltwake", label: "GitHub repository" },
    { href: "https://github.com/Orinks/saltwake/issues", label: "Report an issue" },
  ],
};


export const gameSummaries: GameSummary[] = [
  {
    href: "/midnight-signal",
    title: "The Midnight Signal",
    summary:
      "An audio music trivia roguelite for blind and visually impaired players, broadcast from somewhere past channel 99. Survive the rounds, recover the master tapes, and keep the signal warm. Plays right in the browser.",
    primaryHref: "/midnight-signal",
    primaryLabel: "Play now",
    links: [],
  },
  {
    href: "/games/space-colony-defense/index.html",
    title: "Space Colony Defense",
    summary:
      "An audio game based around a mash-up of Space Invaders-style games and resource management games.",
    primaryHref: "/games/space-colony-defense/game.html",
    primaryLabel: "Play preview",
    links: [
      { href: "https://github.com/Orinks/space-colony-syngen", label: "Syngen prototype source" },
      { href: "https://github.com/Orinks/space-colony-defense", label: "Original project" },
      { href: "https://github.com/nicross/syngen", label: "Syngen on GitHub" },
    ],
  },
  {
    href: freightFate.href,
    title: freightFate.title,
    summary: freightFate.summary,
    primaryHref: freightFate.downloadsHref!,
    primaryLabel: "Downloads",
    links: freightFate.links,
  },
  {
    href: freightFateDispatch.href,
    title: freightFateDispatch.title,
    summary: freightFateDispatch.summary,
    primaryHref: freightFateDispatch.downloadsHref!,
    primaryLabel: "Downloads",
    links: freightFateDispatch.links.filter((link) => link.href.startsWith("https://")),
  },
  {
    href: saltwake.href,
    title: saltwake.title,
    summary: saltwake.summary,
    primaryHref: saltwake.downloadsHref!,
    primaryLabel: "Downloads",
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
