import text from "@/messages/en/grimatonics.json";

// The notes are English text in messages/en/grimatonics.json, keyed by slug,
// so the translated pages read the same keys.
export type GrimSong = {
  slug: string;
  title: string;
  origin: string;
  /** One line: what the song is about now. */
  tagline: string;
  tune: string;
  onRecord: string;
  folklore: string;
  modern: string;
  trivia: string[];
  singers: string;
  duration: string;
  /** The MP3's size, for the download link. */
  megabytes: string;
};

export const audioPath = (slug: string) => `/audio/grimatonics/${slug}.mp3`;

const line = (key: string) => text[key as keyof typeof text];

/** A song's trivia keys, in order: `<slug>.trivia.1`, `<slug>.trivia.2` and so on. */
export const triviaKeys = (slug: string) => Object.keys(text).filter((key) => key.startsWith(`${slug}.trivia.`));

function song(slug: string, title: string, duration: string, megabytes: string): GrimSong {
  return {
    slug,
    title,
    origin: line(`${slug}.origin`),
    tagline: line(`${slug}.tagline`),
    tune: line(`${slug}.tune`),
    onRecord: line(`${slug}.onRecord`),
    folklore: line(`${slug}.folklore`),
    modern: line(`${slug}.modern`),
    trivia: triviaKeys(slug).map(line),
    singers: line(`${slug}.singers`),
    duration,
    megabytes,
  };
}

export const songs: GrimSong[] = [
  song("baa-baa-black-sheep", "Baa Baa Black Sheep (Five Stars)", "2:54", "2.8"),
  song("pop-goes-the-weasel", "Pop Goes the Weasel (Payday)", "2:25", "2.3"),
  song("london-bridge", "London Bridge (The Toll)", "3:08", "3.0"),
  song("wee-willie-winkie", "Wee Willie Winkie (Night Vision)", "2:27", "2.3"),
  song("sing-a-song-of-sixpence", "Sing a Song of Sixpence (Cost of Doing Business)", "2:13", "2.1"),
  song("the-old-woman-who-lived-in-a-shoe", "The Old Woman Who Lived in a Shoe (Temporary)", "2:17", "2.2"),
  song("ring-a-ring-o-roses", "Ring a Ring o' Roses (Next Wave)", "1:46", "1.7"),
  song("ladybird-ladybird", "Ladybird, Ladybird (Fire Season)", "1:48", "1.7"),
  song("malbrough", "Malbrough (Next of Kin)", "1:44", "1.7"),
  song("brahms-lullaby", "Brahms' Lullaby (Shelter)", "2:50", "2.7"),
  song("row-row-row-your-boat", "Row, Row, Row Your Boat (The Crossing)", "1:59", "1.9"),
  song("oranges-and-lemons", "Oranges and Lemons (Final Notice)", "1:55", "1.8"),
  song("who-killed-cock-robin", "Who Killed Cock Robin (Many Hands)", "2:13", "2.1"),
];

/** `key` names the roles in the message files. */
export const cast: { singer: string; key: string; roles: string }[] = [
  { singer: "Robert", key: "cast.robert", roles: line("cast.robert") },
  { singer: "Sarah", key: "cast.sarah", roles: line("cast.sarah") },
  { singer: "Webster", key: "cast.webster", roles: line("cast.webster") },
  { singer: "Andy", key: "cast.andy", roles: line("cast.andy") },
  { singer: "Abe", key: "cast.abe", roles: line("cast.abe") },
  { singer: "Desmond", key: "cast.desmond", roles: line("cast.desmond") },
  { singer: "Richard", key: "cast.richard", roles: line("cast.richard") },
  { singer: "Tracy", key: "cast.tracy", roles: line("cast.tracy") },
];

export const sources: { label: string; href: string }[] = [
  { label: "Baa, Baa, Black Sheep (Wikipedia)", href: "https://en.wikipedia.org/wiki/Baa,_Baa,_Black_Sheep" },
  { label: "London Bridge (Wikipedia)", href: "https://en.wikipedia.org/wiki/London_Bridge" },
  { label: "Willie Winkie, William Miller's 1841 text (Representative Poetry Online)", href: "https://rpo.library.utoronto.ca/content/willie-winkie" },
  { label: "Sing a Song of Sixpence (Wikipedia)", href: "https://en.wikipedia.org/wiki/Sing_a_Song_of_Sixpence" },
  { label: "Gammer Gurton's Garland, 1810 edition (Project Gutenberg)", href: "https://www.gutenberg.org/ebooks/34601" },
  { label: "Ring a Ring o' Roses (Wikipedia)", href: "https://en.wikipedia.org/wiki/Ring_a_Ring_o%27_Roses" },
  { label: "Ladybird, Ladybird (Wikipedia)", href: "https://en.wikipedia.org/wiki/Ladybird,_Ladybird" },
  { label: "Malbrough s'en va-t-en guerre (Wikipedia)", href: "https://en.wikipedia.org/wiki/Malbrough_s%27en_va-t-en_guerre" },
  { label: "Wiegenlied, Brahms' Lullaby (Wikipedia)", href: "https://en.wikipedia.org/wiki/Wiegenlied_(Brahms)" },
  { label: "Row, Row, Row Your Boat (Wikipedia)", href: "https://en.wikipedia.org/wiki/Row,_Row,_Row_Your_Boat" },
  { label: "Oranges and Lemons (Wikipedia)", href: "https://en.wikipedia.org/wiki/Oranges_and_Lemons" },
  { label: "St Sepulchre's and the Newgate bell (British History Online)", href: "https://www.british-history.ac.uk/old-new-london/vol2/pp477-491" },
  { label: "Cock Robin (Wikipedia)", href: "https://en.wikipedia.org/wiki/Cock_Robin" },
];
