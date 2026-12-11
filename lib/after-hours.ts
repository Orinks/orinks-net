import text from "@/messages/en/after-hours.json";

// The notes are English text in messages/en/after-hours.json, keyed by slug,
// so the translated pages read the same keys.
export type Segment = {
  slug: string;
  title: string;
  /** What kind of television it is. */
  tv: string;
  music: string;
  story: string;
  cast: string;
  duration: string;
  /** The MP3's size, for the download link. */
  megabytes: string;
};

export const audioPath = (slug: string) => `/audio/after-hours/${slug}.mp3`;

const line = (key: string) => text[key as keyof typeof text];

function segment(slug: string, title: string, duration: string, megabytes: string): Segment {
  return {
    slug,
    title,
    tv: line(`${slug}.tv`),
    music: line(`${slug}.music`),
    story: line(`${slug}.story`),
    cast: line(`${slug}.cast`),
    duration,
    megabytes,
  };
}

export const segments: Segment[] = [
  segment("sign-on", "Sign-on", "2:08", "2.1"),
  segment("gig-street", "Gig Street", "3:23", "3.3"),
  segment("puttin-on-the-filters", "Puttin' on the Filters", "5:27", "5.2"),
  segment("commercials", "Commercial Break", "2:18", "2.2"),
  segment("splat-patrol", "Splat Patrol!", "4:44", "4.5"),
  segment("defenders-of-the-cloud", "Defenders of the Cloud", "4:49", "4.6"),
  segment("mister-sams-corner", "Mister Sam's Corner", "5:01", "4.8"),
  segment("the-last-payphone", "The Last Payphone", "5:25", "5.2"),
  segment("incompatible", "Incompatible", "4:38", "4.5"),
  segment("news-at-ten", "Channel 3000 News at Ten", "7:13", "6.9"),
  segment("are-you-afraid-of-the-data", "Are You Afraid of the Data?", "6:44", "6.5"),
  segment("infomercial", "The Forever Plan", "2:42", "2.6"),
  segment("starship-obsolete", "Starship Obsolete", "6:18", "6.0"),
  segment("insomnia-and-sign-off", "Insomnia and Sign-off", "4:16", "4.1"),
];

/** `key` names the roles in the message files. */
export const cast: { voice: string; key: string; roles: string }[] = [
  { voice: "Robert", key: "cast.robert", roles: line("cast.robert") },
  { voice: "Sarah", key: "cast.sarah", roles: line("cast.sarah") },
  { voice: "Desmond", key: "cast.desmond", roles: line("cast.desmond") },
  { voice: "Abe", key: "cast.abe", roles: line("cast.abe") },
  { voice: "Richard", key: "cast.richard", roles: line("cast.richard") },
  { voice: "Tracy, Andy and Webster", key: "cast.tracy-andy-and-webster", roles: line("cast.tracy-andy-and-webster") },
  { voice: "Microsoft Mike", key: "cast.microsoft-mike", roles: line("cast.microsoft-mike") },
  { voice: "Microsoft Mary", key: "cast.microsoft-mary", roles: line("cast.microsoft-mary") },
  { voice: "Microsoft Sam", key: "cast.microsoft-sam", roles: line("cast.microsoft-sam") },
  { voice: "DECtalk Paul", key: "cast.dectalk-paul", roles: line("cast.dectalk-paul") },
  { voice: "DECtalk Betty", key: "cast.dectalk-betty", roles: line("cast.dectalk-betty") },
  { voice: "DECtalk Harry", key: "cast.dectalk-harry", roles: line("cast.dectalk-harry") },
  { voice: "DECtalk Frank", key: "cast.dectalk-frank", roles: line("cast.dectalk-frank") },
  { voice: "DECtalk Kit", key: "cast.dectalk-kit", roles: line("cast.dectalk-kit") },
  { voice: "The SSI-263", key: "cast.the-ssi-263", roles: line("cast.the-ssi-263") },
];

export const sources: { label: string; href: string }[] = [
  { label: "The Entertainer (Wikipedia)", href: "https://en.wikipedia.org/wiki/The_Entertainer_(rag)" },
  { label: "Gymnopédies (Wikipedia)", href: "https://en.wikipedia.org/wiki/Gymnop%C3%A9dies" },
  { label: "Liebesträume (Wikipedia)", href: "https://en.wikipedia.org/wiki/Liebestr%C3%A4ume" },
  { label: "Boléro (Wikipedia)", href: "https://en.wikipedia.org/wiki/Bol%C3%A9ro" },
  { label: "Take Me Out to the Ball Game (Wikipedia)", href: "https://en.wikipedia.org/wiki/Take_Me_Out_to_the_Ball_Game" },
  { label: "Danse macabre (Wikipedia)", href: "https://en.wikipedia.org/wiki/Danse_macabre_(Saint-Sa%C3%ABns)" },
  { label: "Also sprach Zarathustra (Wikipedia)", href: "https://en.wikipedia.org/wiki/Also_sprach_Zarathustra" },
  { label: "Beautiful Dreamer (Wikipedia)", href: "https://en.wikipedia.org/wiki/Beautiful_Dreamer" },
  { label: "Auld Lang Syne (Wikipedia)", href: "https://en.wikipedia.org/wiki/Auld_Lang_Syne" },
];
