#!/usr/bin/env node
// Builds data/freight-fate-playlist-songs.json, the song list behind the
// Freightfate Trucker Songs playlist page (/freight-fate/songs), from the
// Freight Fate source:
//
//   - every achievement in crates/ff-core/src/achievements/catalog.rs credits
//     one song in its `inspiration` field ("Artist - Title");
//   - song tribute billboards live in crates/ff-core/src/data/billboards.rs
//     (CORRIDOR_BILLBOARDS and SONG_TRIBUTE_BILLBOARDS) and in placed signs
//     (category "billboard_sign") in data/world_data/*/legs/*.json.
//
// Usage:
//   node scripts/freight-fate-playlist-songs.mjs <path to Freight-Fate checkout>
//
// The checkout should be on the dev branch. The script fails if a billboard
// phrase below is no longer in the game, so a changed sign gets looked at
// instead of silently dropping off the page.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const repo = process.argv[2];
if (!repo) {
  console.error("Usage: node scripts/freight-fate-playlist-songs.mjs <path to Freight-Fate checkout>");
  process.exit(1);
}

// The playlist was synced on December 23, 2026 to the game's achievement
// songs. These three achievements' songs were not found on Spotify then, so
// they are not on the playlist and not on the page.
const NOT_ON_PLAYLIST = new Set(["twenty_five_deliveries", "ten_four_day", "anchorage_delivery"]);

// Playlist order on December 23, 2026: trucking songs first, then the
// location-achievement songs. Achievements added to the game later go after
// these, in catalog order.
const PLAYLIST_ORDER = [
  "thrifty_run", "ten_deliveries", "eastbound_delivery", "first_dispatch", "hooked_a_bad_one",
  "first_on_time", "westbound_delivery", "route_refuel", "hazard_avoided", "three_trucks",
  "first_pickup", "fleet_flagship", "slept_on_route", "max_gross_load", "mountain_clean",
  "roadside_fix", "fifty_deliveries", "clean_delivery", "level_five", "thousand_miles",
  "jake_only_descent", "toll_paid", "new_england_delivery", "grueling_clean", "first_drop_hook",
  "five_hundred_deliveries", "inspection", "owner_operator_buyin", "tank_load", "three_hundred_deliveries",
  "first_delivery", "first_rest_stop", "fleet_upgrade", "bobtail_done", "sleep_before_exhaustion",
  "manual_driver", "heavy_hauler", "five_tractors", "first_day", "restart_at_home",
  "night_shift_regular", "max_level", "alaska_highway_whole", "five_deliveries", "long_haul",
  "radio_three_states", "fuel_fumes", "twenty_five_cities", "home_return", "hundred_deliveries",
  "winslow_arrival", "baton_rouge_arrival", "coast_to_coast", "level_thirty", "spring_weight_load",
  "no_toll_long", "level_three", "three_regions", "level_thirty_five", "fifty_five_mph",
  "fifty_thousand_miles", "state_crossing", "ten_thousand_miles", "bakersfield_arrival", "perfect_streak",
  "southbound_run", "all_regions", "speed_limit_saint", "seventy_five_cities", "traffic_slowing",
  "fifteen_states", "lubbock_arrival", "half_million_miles", "multi_leg_haul", "first_upgrade",
  "spotless_long", "route66_run", "return_trip", "construction_zone", "hundred_k_miles",
  "deadline_squeaker", "multi_state", "quarter_million_miles", "air_ready", "level_fifteen",
  "dawn_run", "hundred_grand", "top_reputation", "hundred_fifty_cities", "detention_paid",
  "half_million_earned", "storm_driving", "friday_thirteenth", "eighty_eight_mph", "sixty_nine_mph",
  "lcv_load", "predictive_crest", "long_day_run", "detroit_run", "deadhorse_delivery",
  "radio_dial_wanderer", "carrier_rehired", "christmas_delivery", "dalton_winter", "scale_regular",
  "thirty_states", "georgia_arrival", "sacramento_arrival", "amarillo_arrival", "jackson_arrival",
  "twenty_five_grand", "hazmat_load", "carrier_step_up", "five_hundred_mile_run", "trainer_ride_along",
  "superior_november", "first_ticket", "first_customs", "wichita_arrival", "new_year_run",
  "midnight_delivery", "texas_triangle", "securement_load", "level_forty", "one_for_the_road",
  "rain_driver", "tulsa_arrival", "authority_active", "whittier_tunnel", "level_twenty_five",
  "every_province", "refused_the_trailer", "jersey_delivery", "never_fought_the_law", "vegas_arrival",
  "doubles_load", "cattle_load", "low_visibility", "restart_34", "chattanooga_arrival",
  "phoenix_arrival", "montana_delivery", "both_coasts_canada", "canada_delivery", "new_orleans_arrival",
  "sixteen_tons", "alaska_delivery", "carrier_first_week", "cattle_ten", "heavy_haul_load",
  "virginia_line", "quebec_winter", "winter_delivery", "memphis_arrival", "dropped_the_bad_one",
  "muskogee_arrival", "month_on_road", "radio_faded_out", "el_paso_arrival", "saginaw_arrival",
  "alberta_delivery", "kansas_city_arrival", "appreciation_week", "brake_smoke", "million_miles",
  "level_ten", "radio_fringe_catch", "every_fleet_tier", "fairbanks_spring", "two_hundred_deliveries",
  "winter_or_wind", "reefer_load", "true_north_run", "abilene_arrival", "meridian_classmate",
  "waco_survivor", "houston_arrival", "fort_worth_arrival", "dakota_delivery", "pnw_delivery",
  "saskatoon_delivery", "wyoming_delivery", "april_first", "four_seasons", "sudbury_saturday",
  "san_antonio_arrival", "big_payday", "self_paid_course", "first_late", "weather_collector",
  "quarter_million_bank", "gulf_coast_by_two", "rep_ninety", "farm_load", "nova_scotia_out",
  "port_load", "laredo_arrival", "garage_repair", "deep_repair", "desert_summer",
  "first_delivery_drop", "laredo_transfer", "all_terrain_route", "high_value_load", "break_taken",
  "coffee_regular", "second_ticket", "jam_and_cones", "norcal_giants", "nashville_delivery",
  "birmingham_morning", "all_upgrades", "kentucky_delivery", "appalachia_delivery",
];

// Billboard song tributes, by achievement id. Each phrase is text from a
// billboard in the game that names the song, or names its artist and points
// to the song. The road comes from where the sign lives in the source.
const BILLBOARD_TRIBUTES = {
  first_pickup: ["They sang Roll On for every eighteen wheeler"],
  first_day: ["same name as the Franklin County Trucking Company"],
  first_on_time: ["Dave Dudley made Six Days on the Road"],
  clean_delivery: ["The girl on the billboard? Wrong billboard."],
  five_deliveries: ["Willie Nelson's hometown. He's on the road again."],
  level_three: ["Night Moves and Turn the Page came off these roads"],
  low_visibility: ["Think Foggy Mountain Breakdown"],
  first_upgrade: ["Commander Cody raced a Hot Rod Lincoln up this grade"],
  eastbound_delivery: ["flat-out famous with East Bound and Down"],
  route66_run: ["Bobby Troup gave it a song"],
  phoenix_arrival: ["The desert gave us By the Time I Get to Phoenix"],
  wichita_arrival: ["Wichita Lineman was about a man up one of these"],
  lubbock_arrival: ["Mac Davis kept it in his rear view mirror"],
  tulsa_arrival: ["Set your watch to Tulsa Time"],
  vegas_arrival: ["Elvis said Viva."],
  georgia_arrival: ["Gladys Knight caught the Midnight Train home to it"],
  all_regions: ["Hank Snow claimed he'd been everywhere"],
  hundred_deliveries: ["Listen to their Call Me the Breeze"],
  level_thirty: ["the same year he was King of the Road"],
  three_trucks: ["Her big one, Eighteen Wheels and a Dozen Roses"],
  birmingham_morning: ["Birmingham by eight thirty in the morning?"],
  kentucky_delivery: ["Brit Taylor wrote Kentucky Blue about home"],
  jersey_delivery: ["Elle King sings one called Jersey Giant"],
  waco_survivor: ["Croy and the Boys wrote Don't Let Me Die in Waco"],
  gulf_coast_by_two: ["Biloxi by two?"],
  nashville_delivery: ["Curtis Grimes wrote Ten Year Town about the wait"],
  appalachia_delivery: ["Dirty Grass Soul sang Back to the Holler"],
  wyoming_delivery: ["Chancey Williams sings it from right up the road"],
  norcal_giants: ["Andrew Gabbard wrote one called Redwood"],
  pnw_delivery: ["Colby Acuff and the Western White Pines both grew up here"],
  el_paso_arrival: ["Marty Robbins sang El Paso City"],
  laredo_arrival: ["El Paso City and the Streets of Laredo"],
  baton_rouge_arrival: ["Kris Kristofferson set Me and Bobby McGee hitchhiking out of here"],
  southbound_run: ["Southbound never sounded better than it does on this stretch"],
  scale_regular: ["The Weight is about a stranger rolling in looking for a bed"],
  level_twenty_five: ["One question, Are You Sure Hank Done It This Way"],
  fleet_flagship: ["Give the Phantom the right of way"],
  bobtail_done: ["The Willis Brothers needed forty acres to turn a rig around"],
  muskogee_arrival: ["Merle Haggard put it on the map"],
  saginaw_arrival: ["Lefty Frizzell made a fishing town famous"],
  san_antonio_arrival: ["New San Antonio Rose still blooms"],
  new_orleans_arrival: ["Willie Nelson sang the City of New Orleans down it"],
  houston_arrival: ["Larry Gatlin measured this trip in days and just called the song Houston"],
  winslow_arrival: ["The Eagles sang Take It Easy about it", "Winslow, Arizona, is ahead. You know the song."],
  chattanooga_arrival: ["The Choo Choo is a real train"],
  abilene_arrival: ["George Hamilton the Fourth made the town sound gentle as a Sunday"],
  night_shift_regular: ["Night Moves and Turn the Page came off these roads"],
  dropped_the_bad_one: ["Move It On Over. He meant the dog"],
  detention_paid: ["The Dock of the Bay is at the far end of this road"],
  sixteen_tons: ["Tennessee Ernie Ford counted Sixteen Tons of it"],
  every_province: ["This Land Is Your Land. This billboard is somebody else's."],
};

function unescapeRust(text) {
  return text.replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c));
}

function readAchievements() {
  const source = readFileSync(path.join(repo, "crates/ff-core/src/achievements/catalog.rs"), "utf8");
  const body = source.slice(source.indexOf("pub static ACHIEVEMENTS"));
  const rows = [];
  for (const block of body.split(/\n\s*Achievement\s*\{/).slice(1)) {
    const field = (key) => {
      const m = new RegExp(`\\b${key}:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(block);
      return m ? unescapeRust(m[1]) : null;
    };
    const hidden = /hidden:\s*true/.test(block);
    const id = field("id");
    if (!id) continue;
    rows.push({ id, name: field("name"), category: field("category"), inspiration: field("inspiration"), hidden });
  }
  return rows;
}

// Every billboard line in the game, with the road it is on (null for the
// anywhere pool).
function readBillboards() {
  const signs = [];
  const source = readFileSync(path.join(repo, "crates/ff-core/src/data/billboards.rs"), "utf8");
  const corridorStart = source.indexOf("pub const CORRIDOR_BILLBOARDS");
  const anywhereStart = source.indexOf("pub const SONG_TRIBUTE_BILLBOARDS");
  let road = null;
  for (const line of source.slice(corridorStart, anywhereStart).split("\n")) {
    const key = /^\s*\("([^"]+)", &\[/.exec(line);
    if (key) {
      road = key[1];
      continue;
    }
    if (line.trim().startsWith("//")) continue;
    for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      if (m[1].length > 25) signs.push({ text: unescapeRust(m[1]), roads: [road] });
    }
  }
  const anywhereEnd = source.indexOf("];", anywhereStart);
  for (const m of source.slice(anywhereStart, anywhereEnd).matchAll(/^\s*"((?:[^"\\]|\\.)*)",?$/gm)) {
    signs.push({ text: unescapeRust(m[1]), roads: [null] });
  }

  const placed = new Map();
  const legsRoot = path.join(repo, "data/world_data");
  for (const country of readdirSync(legsRoot)) {
    let files;
    try {
      files = readdirSync(path.join(legsRoot, country, "legs"));
    } catch {
      continue;
    }
    for (const file of files.filter((f) => f.endsWith(".json"))) {
      const data = JSON.parse(readFileSync(path.join(legsRoot, country, "legs", file), "utf8"));
      for (const leg of data.legs ?? []) {
        const visit = (value) => {
          if (Array.isArray(value)) {
            value.forEach(visit);
          } else if (value && typeof value === "object") {
            if (value.category === "billboard_sign" && typeof value.spoken === "string") {
              const entry = placed.get(value.spoken) ?? new Set();
              if (leg.highway) entry.add(leg.highway);
              placed.set(value.spoken, entry);
            }
            Object.values(value).forEach(visit);
          }
        };
        visit(leg);
      }
    }
  }
  for (const [text, roads] of placed) signs.push({ text, roads: [...roads] });
  return signs;
}

const STATES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "DC", FL: "Florida", GA: "Georgia", HI: "Hawaii",
  ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

function roadName(road) {
  if (road === null) return null;
  const m = /^([A-Z]+)-(.+)$/.exec(road);
  if (!m) return road;
  if (m[1] === "I") return `Interstate ${m[2]}`;
  if (m[1] === "US") return `US ${m[2]}`;
  // State and provincial routes: "OK-351" reads as "Oklahoma 351".
  return STATES[m[1]] ? `${STATES[m[1]]} ${m[2]}` : road;
}

function joinList(items) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function billboardLabel(roads) {
  const named = [...new Set(roads.filter((r) => r !== null).map(roadName))].sort();
  if (named.length === 0) return "Billboard";
  return `Billboard on ${joinList(named)}`;
}

const achievements = readAchievements();
const signs = readBillboards();
const byId = new Map(achievements.map((a) => [a.id, a]));

const problems = [];
for (const id of [...NOT_ON_PLAYLIST, ...PLAYLIST_ORDER, ...Object.keys(BILLBOARD_TRIBUTES)]) {
  if (!byId.has(id)) problems.push(`achievement ${id} is no longer in the catalog`);
}

const billboards = {};
for (const [id, phrases] of Object.entries(BILLBOARD_TRIBUTES)) {
  const roads = [];
  for (const phrase of phrases) {
    const hits = signs.filter((s) => s.text.includes(phrase));
    if (hits.length === 0) problems.push(`billboard text "${phrase}" (${id}) is no longer in the game`);
    for (const hit of hits) roads.push(...hit.roads);
  }
  billboards[id] = billboardLabel(roads);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

const orderIndex = new Map(PLAYLIST_ORDER.map((id, i) => [id, i]));
const songs = achievements
  .filter((a) => !NOT_ON_PLAYLIST.has(a.id))
  .map((a, catalogIndex) => ({ a, catalogIndex }))
  .sort((x, y) => {
    const xi = orderIndex.get(x.a.id) ?? PLAYLIST_ORDER.length + x.catalogIndex;
    const yi = orderIndex.get(y.a.id) ?? PLAYLIST_ORDER.length + y.catalogIndex;
    return xi - yi;
  })
  .map(({ a }) => {
    const split = a.inspiration.indexOf(" - ");
    if (split < 0) throw new Error(`inspiration without " - ": ${a.id}`);
    return {
      achievementId: a.id,
      song: a.inspiration.slice(split + 3),
      artist: a.inspiration.slice(0, split),
      achievement: a.name,
      hidden: a.hidden,
      billboard: billboards[a.id] ?? null,
    };
  });

let revision = "unknown";
try {
  revision = execFileSync("git", ["-C", repo, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
} catch {}

const out = {
  source: `orinks-games/Freight-Fate ${revision}`,
  playlist: "3nDfYlTVy4D1jmxrQfelKS",
  songs,
};
const target = path.join(import.meta.dirname, "..", "data", "freight-fate-playlist-songs.json");
writeFileSync(target, JSON.stringify(out, null, 2) + "\n");
const withBillboard = songs.filter((s) => s.billboard).length;
console.log(
  `${songs.length} songs written to ${path.relative(process.cwd(), target)}: ` +
    `${songs.length} achievement songs, ${withBillboard} also on billboards, ` +
    `${songs.filter((s) => s.hidden).length} hidden achievements.`,
);
