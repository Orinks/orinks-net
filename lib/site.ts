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
  { href: "/primeplay-tv", label: "PrimePlay TV" },
  { href: "/saltwake", label: "Saltwake" },
  { href: "/saltwake/web", label: "Saltwake on the web" },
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
  tagline: saltwakeText["saltwake.tagline"],
  summary: saltwakeText["saltwake.summary"],
  status: saltwakeText["saltwake.status"],
  features: [1, 2, 3, 4, 5, 6].map((n) => saltwakeText[`saltwake.feature.${n}` as keyof typeof saltwakeText]),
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
    summaryKey: "saltwake.summary",
    summaryNamespace: "saltwake",
    primaryHref: saltwake.downloadsHref!,
    primaryLabel: "Downloads",
    primaryKey: "card.downloads",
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
