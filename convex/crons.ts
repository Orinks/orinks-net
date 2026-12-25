import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Freight Fate's write rate limiter keeps one counter per driver and rolls it
// over in place, so all that is left to sweep is drivers who have stopped
// playing — plus the window-keyed rows the old scheme left behind. Hourly is
// plenty against a day-long retention, and the pass is batched.
crons.interval(
  "clear spent Freight Fate rate limit counters",
  { hours: 1 },
  internal.freightFateRateLimit.cleanupFreightFateRateLimits,
  {},
);

// Uploads rejected for self-contradicting arithmetic are kept so a human can
// review the verdict before deciding anything. Each row carries a whole save
// payload, so the review window is finite: sweep what has aged past it. Daily
// is plenty for a ninety-day window, and the pass is batched.
crons.interval(
  "drop reviewed-window Freight Fate rejected uploads",
  { hours: 24 },
  internal.freightFateSaves.pruneRejectedUploads,
  {},
);

// Integrity reviews share the same ninety-day window, counted from a career's
// last marked backup, and get the same daily batched sweep.
crons.interval(
  "drop reviewed-window Freight Fate integrity observations",
  { hours: 24 },
  internal.freightFateSaves.pruneIntegrityObservations,
  {},
);

// The owner's digest of careers waiting for review: 13:00 UTC is 9 a.m.
// Eastern. Sends nothing on a day with nothing new.
crons.daily(
  "email the Freight Fate review digest",
  { hourUTC: 13, minuteUTC: 0 },
  internal.freightFateReviewDigest.sendReviewDigest,
  {},
);

// Activation rows live ten minutes unclaimed, and a claim restarts a
// two-minute collection window, so the longest-lived row is one claimed at
// the last second: about twelve minutes. They are deleted the moment they
// are redeemed, so all this sweeps is codes nobody finished. Hourly is
// plenty against a twelve-minute ceiling, and the pass is batched.
crons.interval(
  "drop expired Freight Fate activations",
  { hours: 1 },
  internal.freightFateActivation.sweepExpiredActivations,
  {},
);

// Drivers whose game stopped talking to us. Expiry used to ride along on
// heartbeat writes, which worked while every beat touched the board table;
// now that a beat usually writes nothing there, a crashed game would sit on
// the board until somebody else changed status. Every minute against a
// six-minute window, and a tick with nobody overdue reads one empty index
// range and writes nothing -- which is the point, because a sweep that wrote
// every tick would wake every browser watching the board once a minute.
crons.interval(
  "drop Freight Fate drivers whose heartbeat stopped",
  { minutes: 1 },
  internal.freightFate.sweepStalePresence,
  {},
);

// Radio stations players suggested, waiting for the owner. A separate email
// from the career digest, at the same hour, sent only when a suggestion
// arrived since the last one.
crons.daily(
  "email the Freight Fate station digest",
  { hourUTC: 13, minuteUTC: 0 },
  internal.freightFateStationVetting.sendStationDigest,
  {},
);

// Accepted stations' streams, re-checked overnight (08:00 UTC is the small
// hours across the US). A stream that fails several nights in a row leaves
// the community station list until it answers again.
crons.daily(
  "re-check accepted Freight Fate station streams",
  { hourUTC: 8, minuteUTC: 0 },
  internal.freightFateStationVetting.recheckAcceptedStations,
  {},
);

// Leftover Mastodon tokens from the removed sharing feature, deleted without
// contacting any Mastodon server. Does nothing once the tables are empty.
crons.interval(
  "drop leftover Mastodon tokens",
  { hours: 1 },
  internal.freightFateMastodonPurge.purgeMastodonRows,
  {},
);

// Connect codes for Hearken games that nobody entered.
crons.interval(
  "drop expired game connect codes",
  { hours: 1 },
  internal.games.sweepExpiredActivations,
  {},
);

// Live dispatch: lapse orders whose time ran out (the desk hears each one),
// then the night desk offers a load to any signed-on, empty carrier driver
// with nothing queued. Five minutes is well inside a load offer's day-long
// pickup window and a driver's sign-on. Reads nothing while
// FREIGHT_FATE_LIVE_DISPATCH is off.
crons.interval(
  "run the Freight Fate night dispatcher",
  { minutes: 5 },
  internal.freightFateDispatch.dispatchTick,
  {},
);

// Dispatch orders closed, and replies the desk heard, more than thirty days
// ago. Daily, batched.
crons.interval(
  "drop old Freight Fate dispatch mail",
  { hours: 24 },
  internal.freightFateDispatch.pruneDispatchMail,
  {},
);

// A problem report a player never finished on the web form: its logs are
// dropped after a day. Hourly, batched.
crons.interval(
  "drop unfinished problem report drafts",
  { hours: 1 },
  internal.problemReports.expireDrafts,
  {},
);

// The driver newspaper: every day at noon UTC (7 a.m. Eastern, 8 in summer)
// read the day's events into the week's tallies; on Monday, close the week
// and publish. Reads nothing while FREIGHT_FATE_PAPER is off. An hour ahead
// of the review digest, which reports a failed build.
crons.daily(
  "write the Freight Fate paper",
  { hourUTC: 12, minuteUTC: 0 },
  internal.freightFatePaper.runPaperSchedule,
  {},
);

// Guest drivers nobody has used for 90 days are deleted with their tokens
// and board status. Daily, one page of drivers at a time.
crons.interval(
  "drop unused Freight Fate guest drivers",
  { hours: 24 },
  internal.freightFateGuests.expireUnusedGuests,
  {},
);

export default crons;
