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

// The apps' text lives in messages/en/projects.json, keyed by the page's
// address without its slash; localizeProject (lib/project-pages.ts) reads the
// same keys in the page's language.
const projectLine = (key: keyof typeof projectText) => projectText[key];
const projectLinks = (repo: string) => [
  { href: `https://github.com/${repo}`, label: projectLine("links.github"), key: "links.github" },
  { href: `https://github.com/${repo}/issues`, label: projectLine("links.issues"), key: "links.issues" },
];

export const portkeyDropMaintainerNote = projectLine("portkeydrop.maintainerNote");

export const projectSummaries: ProjectPage[] = [
  {
    href: "/accessiweather",
    title: "AccessiWeather",
    tagline: projectLine("accessiweather.tagline"),
    summary: projectLine("accessiweather.summary"),
    status: projectLine("accessiweather.status"),
    features: [
      projectLine("accessiweather.feature.1"),
      projectLine("accessiweather.feature.2"),
      projectLine("accessiweather.feature.3"),
      projectLine("accessiweather.feature.4"),
      projectLine("accessiweather.feature.5"),
    ],
    downloadsHref: "/accessiweather/downloads",
    manualHref: "/accessiweather/user-manual",
    links: projectLinks("Orinks/AccessiWeather"),
  },
  {
    href: "/portkeydrop",
    title: "PortkeyDrop",
    tagline: projectLine("portkeydrop.tagline"),
    summary: projectLine("portkeydrop.summary"),
    status: projectLine("portkeydrop.status"),
    maintainerNote: portkeyDropMaintainerNote,
    features: [
      projectLine("portkeydrop.feature.1"),
      projectLine("portkeydrop.feature.2"),
      projectLine("portkeydrop.feature.3"),
      projectLine("portkeydrop.feature.4"),
      projectLine("portkeydrop.feature.5"),
    ],
    downloadsHref: "/portkeydrop/downloads",
    links: projectLinks("Nick6489/PortkeyDrop"),
  },
  {
    href: "/station-scout",
    title: "Station Scout",
    tagline: projectLine("station-scout.tagline"),
    summary: projectLine("station-scout.summary"),
    status: projectLine("station-scout.status"),
    audience: projectLine("station-scout.audience"),
    features: [
      projectLine("station-scout.feature.1"),
      projectLine("station-scout.feature.2"),
      projectLine("station-scout.feature.3"),
      projectLine("station-scout.feature.4"),
      projectLine("station-scout.feature.5"),
    ],
    downloadsHref: "/station-scout/downloads",
    links: projectLinks("Orinks/station-scout"),
  },
  {
    href: "/accessiclock",
    title: "AccessiClock",
    tagline: projectLine("accessiclock.tagline"),
    summary: projectLine("accessiclock.summary"),
    status: projectLine("accessiclock.status"),
    audience: projectLine("accessiclock.audience"),
    features: [projectLine("accessiclock.feature.1")],
    downloadsHref: "/accessiclock/downloads",
    links: [{ href: "https://github.com/Orinks", label: projectLine("links.orinksGithub"), key: "links.orinksGithub" }],
  },
  {
    href: "/spectra",
    title: "Spectra",
    tagline: projectLine("spectra.tagline"),
    summary: projectLine("spectra.summary"),
    status: projectLine("spectra.status"),
    audience: projectLine("spectra.audience"),
    features: [
      projectLine("spectra.feature.1"),
      projectLine("spectra.feature.2"),
      projectLine("spectra.feature.3"),
    ],
    downloadsHref: "/spectra/downloads",
    links: [projectLinks("Orinks/spectra")[0]],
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
