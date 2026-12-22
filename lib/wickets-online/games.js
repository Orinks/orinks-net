// The games with ranked boards, and the kinds of run each posts.
//
// A kind is "<game>-<period>", such as "safecracker-daily", and names the
// rules a run must have been played with and the context it started from.
// `score` reads the number a board ranks from a verified outcome; higher is
// better. `burst` is the most keys a person can press within the window
// the rules count (`Result::burst`): more than that and the run is held
// back for a look instead of shown; a game without it is not checked.
//
// `relaxed: true` gives a game with a pace setting a second board per
// period, "<game>-<period>-relaxed", for runs at the relaxed pace. It is
// the same challenge from the same seed, so it shares the base kind's seed.
// A list of periods gives only those periods a relaxed board.
//
// `context(period, key)` gives the context a run must start from, for rules
// that change with the date the challenge key names; without it a run
// starts from `{ period }`.
//
// A holiday mode or special gets `season`: its kinds exist only while
// `season.open(ms)` is true, so outside it the server answers as if the
// board never existed, and a board is kept per season, keyed by the year
// the season opened in (`season.key(ms)`), frozen once the season ends.

// A holiday special's boards are open only in its season, the days the
// launcher lists it (`every_keeper` in the game), without the catch-up
// weeks after. The game's `online::SPECIALS` has the same dates. The
// seasonal games in the collection are played all year, and so are their
// boards.

// The Christmas season, 27 November to 26 December (UTC).
export const christmas = {
  open: (ms) => {
    const d = new Date(ms);
    return (d.getUTCMonth() === 10 && d.getUTCDate() >= 27) || (d.getUTCMonth() === 11 && d.getUTCDate() <= 26);
  },
  key: (ms) => String(new Date(ms).getUTCFullYear()),
  start: (ms) => Date.UTC(new Date(ms).getUTCFullYear(), 10, 27),
  end: (ms) => Date.UTC(new Date(ms).getUTCFullYear(), 11, 27),
};

// Halloween's run-up and day, 17 October to 1 November (UTC).
export const halloween = {
  open: (ms) => {
    const d = new Date(ms);
    return (d.getUTCMonth() === 9 && d.getUTCDate() >= 17) || (d.getUTCMonth() === 10 && d.getUTCDate() <= 1);
  },
  key: (ms) => String(new Date(ms).getUTCFullYear()),
  start: (ms) => Date.UTC(new Date(ms).getUTCFullYear(), 9, 17),
  end: (ms) => Date.UTC(new Date(ms).getUTCFullYear(), 10, 2),
};

// The year a winter starts in: January to June belong to last year's.
const winterYear = (ms) => {
  const d = new Date(ms);
  return d.getUTCMonth() <= 5 ? d.getUTCFullYear() - 1 : d.getUTCFullYear();
};

// Winter, 27 November to the end of February (UTC), keyed by the year it
// starts in.
export const winter = {
  open: (ms) => {
    const d = new Date(ms);
    const m = d.getUTCMonth();
    return m === 11 || m <= 1 || (m === 10 && d.getUTCDate() >= 27);
  },
  key: (ms) => String(winterYear(ms)),
  start: (ms) => Date.UTC(winterYear(ms), 10, 27),
  end: (ms) => Date.UTC(winterYear(ms) + 1, 2, 1),
};

// `round` gives a game an all-time board, "<game>-best" (one a season for
// a holiday game), for regular rounds played from a seed the site signed.
// It reads the setup a posted round says it was played with, and gives it
// back as the rules should replay it, or null when the game plays no such
// round.

/**
 * The first day of a challenge's period, as [month, day] in UTC, from its
 * key: "2026-12-03" is itself, "2026-W49" its Monday (30 November) and
 * "2026-12" the 1st.
 */
export function firstDay(period, key) {
  const year = Number(key.slice(0, 4));
  if (period === "weekly") {
    // 4 January is always in week 1.
    const jan4 = Date.UTC(year, 0, 4);
    const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 86_400_000;
    const d = new Date(monday + (Number(key.slice(6)) - 1) * 7 * 86_400_000);
    return [d.getUTCMonth() + 1, d.getUTCDate()];
  }
  return [Number(key.slice(5, 7)), period === "daily" ? Number(key.slice(8, 10)) : 1];
}

/** A round with nothing to choose: one regular round from its seed. */
const plainRound = (context) => (context?.round === true ? { period: "daily", round: true } : null);

/** Safecracker's safes on the title's list. */
const SAFES = 10;

export const GAMES = {
  safecracker: {
    rules: "safecracker",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
    relaxed: true,
    // A safe from the title's list, any of the ten.
    round: (context) =>
      context?.round === true && Number.isInteger(context.safe) && context.safe >= 1 && context.safe <= SAFES
        ? { period: "daily", round: true, safe: context.safe }
        : null,
  },
  // Played at the player's own pace, one step a key: no burst to check.
  belfry: {
    rules: "belfry",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    round: plainRound,
  },
  "fireside-patience": {
    rules: "fireside-patience",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    round: plainRound,
  },
  "riverboat-dice": {
    rules: "riverboat-dice",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    round: plainRound,
  },
  // Throttle, ping and buoy keys can land together, so a little more room.
  "sonar-dive": {
    rules: "sonar-dive",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
    round: plainRound,
  },
  // Played at the player's own pace, one move a key; ranks rounds won.
  pebbles: {
    rules: "pebbles-challenge",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
  },
  // Played at the player's own pace, one input a key: coins at the door.
  "dead-mans-hand": {
    rules: "dead-mans-hand",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
  },
  // Walking, the bag and the hammer can land close together.
  "cold-snap": {
    rules: "cold-snap",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // One snowball a key, on the beat.
  "grandmas-grudge": {
    rules: "grandmas-grudge",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
    season: christmas,
    // The big night brings the limper only in December.
    context: (period, key) => ({ period, limper: period === "monthly" && key.endsWith("-12") }),
  },
  // Packs, sends, errands and shooing, a quarter second at a time.
  "more-snow": {
    rules: "more-snow",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 14,
    season: christmas,
  },
  // One gift a chimney; relaxed flights have their own boards.
  "sleigh-night": {
    rules: "sleigh-night",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
    season: christmas,
    relaxed: true,
  },
  // Spins started, a quarter second at a time.
  "snowfall-skate": {
    rules: "snowfall-skate",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
    season: winter,
  },
  // Dustfall: Tonight's sky, Siege week and The long watch. The gun keys
  // repeat while held, so no burst to check.
  dustfall: {
    rules: "dustfall",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
  },
  // Shakes and sends on the belt; the desk is not counted.
  "winter-wonderland": {
    rules: "winter-wonderland",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    // The monthly is all at the desk, which has no clock: no relaxed board.
    relaxed: ["daily", "weekly"],
    // The daily is the Wish Desk on odd days of the month.
    context: (period, key) => ({ period, odd_day: period === "daily" && Number(key.slice(8, 10)) % 2 === 1 }),
  },
  // Answers to calls, a quarter second at a time; relaxed shifts have
  // their own boards.
  "signal-box": {
    rules: "signal-box",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
    relaxed: true,
  },
  // Steps and freezes, a quarter second at a time; a held arrow steps
  // five times a second. Relaxed runs have their own boards.
  "pantry-mouse": {
    rules: "pantry-mouse",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // Starts and engine changes, a quarter second at a time, with room for
  // a fast feathering thumb; relaxed runs have their own boards.
  "soft-landing": {
    rules: "soft-landing",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
    relaxed: true,
  },
  // Shifts, steps, crouches and shoos, a quarter second at a time;
  // relaxed runs have their own boards.
  tightrope: {
    rules: "tightrope",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
    relaxed: true,
  },
  // Changes in the riding keys and hops, a quarter second at a time;
  // relaxed rides have their own boards. The daily's bike goes by the
  // weekday, Monday 0.
  freewheel: {
    rules: "freewheel",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 12,
    relaxed: true,
    context: (period, key) => ({
      period,
      weekday: period === "daily" ? (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7 : 0,
    }),
  },
  // Lane shifts, shots and tools, a quarter second at a time; relaxed runs
  // have their own boards.
  "neon-rail": {
    rules: "neon-rail",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
    relaxed: true,
  },
  // Service stands still while a line is said, and players walk the
  // counter while each spot is named, so keys bunch up in its time: no
  // burst to check. Relaxed shows have their own boards. The monthly mode
  // goes by the month, and the daily and weekly stock the seasonal
  // desserts of their first day: the weekly's Monday.
  "order-up": {
    rules: "order-up",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    relaxed: true,
    context: (period, key) => {
      const [month, day] = firstDay(period, key);
      return { period, month, day };
    },
  },
  // One key a step and time never scores: no burst to watch.
  "the-echo": {
    rules: "the-echo",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
  },
  // Loop speed never scores. Rank room points before the local bonus.
  "mantel-clocks": {
    rules: "mantel-clocks",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    relaxed: true,
  },
  // Pin Deck: pins in the daily game and the monthly series, spares made
  // in the weekly. Only the ball keys count toward the burst: the line
  // keys repeat while held.
  "midnight-lanes": {
    rules: "midnight-lanes",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
  // Clover Jig: the dance runs a millisecond a step. One key answers each
  // call, and a stray or wrong one scores nothing, so six in a quarter
  // second is a flail, not a dance.
  "clover-jig": {
    rules: "clover-jig",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
  },
  // Graveyard Shuffle: the same dance as Clover Jig, with monsters for
  // steps. A Halloween special, so its boards follow its season.
  "graveyard-shuffle": {
    rules: "graveyard-shuffle",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    season: halloween,
  },
  // Cupid's Quiver: the sky runs 120 steps a second. Only the draw key
  // counts toward the burst: a shot needs a full draw of most of a second,
  // and Left and Right repeat while held. Open all year.
  "cupids-quiver": {
    rules: "cupids-quiver",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 4,
  },
  // Dragon Dance: the street runs 240 substeps a second. Lane steps and
  // rears count; a pearl that jumps across the street takes four quick
  // steps and a rear can follow, so eight in a quarter second is a
  // script. Open all year.
  "dragon-dance": {
    rules: "dragon-dance",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
  // Liberty Lights: a show's round runs 100 steps a second while the show
  // or the count-in plays. Only launches count toward the burst; a show
  // can put two or three fireworks up close together. Open all year. The
  // monthly festival goes by the month.
  "liberty-lights": {
    rules: "liberty-lights",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    context: (period, key) => ({ period, month: period === "monthly" ? Number(key.slice(5, 7)) : 0 }),
  },
  // Steps, catches and jars set free, a quarter second at a time: one
  // hand on the arrows and one tapping on the blink.
  "firefly-meadow": {
    rules: "firefly-meadow",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
  // One key a stroke at a station, a quarter second at a time; relaxed
  // dinners have their own boards.
  "harvest-feast": {
    rules: "harvest-feast",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // Basket Run: steps, banks and the start key, a quarter second at a time.
  // Running across five lanes to the cart and banking is five keys.
  // Relaxed runs have their own boards. Open all year, like the other
  // seasonal games.
  "basket-run": {
    rules: "basket-run",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // Haunted Hallways: steps, takes, the carried-thing key and hints, a
  // quarter second at a time; a player runs a cleared room's path to the
  // door at a few steps a second. Relaxed runs have their own boards. Open
  // all year, like the other seasonal games.
  "haunted-hallways": {
    rules: "haunted-hallways",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // One key a step and time never scores: no burst to watch. The sky is
  // the season of the period's first day, so a week that starts in
  // November keeps the autumn sky into December.
  stargazer: {
    rules: "stargazer",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    context: (period, key) => ({ period, month: firstDay(period, key)[0] }),
  },
  // The kettle and the steep run on a fixed clock. Only the keys that
  // change the cup are counted (the shelf and cup arrows are not), so a
  // quarter second holds at most a hurried few.
  "slow-kettle": {
    rules: "slow-kettle",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
  },
  // The walk, the chorus and the count each run on a fixed clock. The
  // birds and the way the flocks fly follow the season of the first day.
  // Changing the count is held to repeat, so it is not counted; the rest
  // is a key at a time.
  "birdsong-trail": {
    rules: "birdsong-trail",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    context: (period, key) => ({ period, month: firstDay(period, key)[0] }),
    burst: 6,
  },
  // Taps of the four arrows count; holding one keeps the canoe turning or
  // paddling without more presses. Two hands tapping a turn and a stroke
  // as fast as they can reach 6 in a quarter second.
  "lantern-lake": {
    rules: "lantern-lake",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
  // Keys in the garden count: the arrows, water, tend, the bench and
  // asking to pull a plant up. A seed chosen from the packet, a yes to the
  // compost and coming back to a garden left partway do not.
  "rooftop-garden": {
    rules: "rooftop-garden",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
  // Lamplighter: one key a step or a reach. A quick player taps a few
  // steps toward the next lamp and reaches, about three keys in a quarter
  // second; a swipe held to walk repeats five times a second.
  "lamplighter": {
    rules: "lamplighter",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
  },
  // Tide Pools: walk, lean and gather, one key at a time. Keys pressed
  // while the shore holds for a line all land in one step and count once,
  // so the burst counts steps with keys: a quick player walks three or
  // four pools in a quarter second. Relaxed runs have their own boards.
  "tide-pools": {
    rules: "tide-pools",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
    relaxed: true,
  },
  // Little Rapids: Left and Right steer while held, Shift gives a hard
  // stroke. Only a turn of the steering and a hard stroke count as
  // presses; letting go does not. Weaving between catches is two or three
  // turns in a quarter second, with a stroke on top.
  "little-rapids": {
    rules: "little-rapids",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 6,
  },
  // Keys pressed in the hamlet in a quarter second: chopping, quarrying and
  // walking are taps, so a fast hand on two keys makes 4. Menu choices are
  // not counted; the day stands still while a menu is open.
  larkfield: {
    rules: "larkfield",
    periods: ["daily", "weekly", "monthly"],
    score: (outcome) => outcome.score,
    burst: 8,
  },
};
