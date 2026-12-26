import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { paperTables } from "./freightFatePaperSchema";

const strictTriviaQuestionFormat = v.union(
  v.literal("award-desk"),
  v.literal("chart-wire"),
  v.literal("world-signal"),
  v.literal("instrument-detective"),
  v.literal("studio-lab"),
  v.literal("night-timeline"),
  v.literal("archive-clue"),
  v.literal("odd-one-out"),
  v.literal("needle-drop"),
  v.literal("sound-lab"),
);

const triviaQuestionFormat = v.union(
  strictTriviaQuestionFormat,
  v.literal("legacy-trivia"),
);

const triviaClipAttribution = v.object({
  creator: v.string(),
  copyrightNotice: v.string(),
  licenseTitle: v.string(),
  licenseUrl: v.string(),
  sourceTitle: v.string(),
  sourceUrl: v.string(),
});

const strictTriviaQuestionSnapshot = v.object({
  id: v.string(),
  category: v.string(),
  difficulty: v.number(),
  format: strictTriviaQuestionFormat,
  prompt: v.string(),
  choices: v.array(v.string()),
  answer: v.number(),
  explanation: v.string(),
  source: v.object({
    publisher: v.string(),
    title: v.string(),
    url: v.string(),
    accessedAt: v.string(),
    evidenceSummary: v.string(),
  }),
  aliases: v.optional(v.array(v.string())),
  // Convex object field names must be ASCII. Written pronunciation forms may
  // contain accents, so persist them as entries instead of record keys.
  pronunciations: v.optional(
    v.array(
      v.object({
        written: v.string(),
        spoken: v.string(),
      }),
    ),
  ),
  clip: v.optional(
    v.object({
      id: v.string(),
      provider: v.union(
        v.literal("audius"),
        v.literal("feed-clips"),
        v.literal("remote-open"),
      ),
      providerAssetId: v.string(),
      startSeconds: v.number(),
      durationSeconds: v.number(),
      textClue: v.string(),
      attribution: triviaClipAttribution,
    }),
  ),
  voice: v.optional(v.union(v.string(), v.literal(false))),
});

const legacyTriviaQuestionSnapshot = v.object({
  id: v.string(),
  category: v.string(),
  difficulty: v.number(),
  format: v.literal("legacy-trivia"),
  prompt: v.string(),
  choices: v.array(v.string()),
  answer: v.number(),
  explanation: v.optional(v.string()),
  source: v.optional(v.string()),
});

const triviaQuestionSnapshot = v.union(
  strictTriviaQuestionSnapshot,
  legacyTriviaQuestionSnapshot,
);

export default defineSchema({
  // Hearken games' verified runs (convex/games.ts). One player per
  // orinks.net account, shared by every game; tokens are per game.
  gamesPlayers: defineTable({
    playerId: v.string(),
    authSubject: v.string(),
    displayName: v.string(),
    // displayName lowercased, so names stay unique ignoring case.
    nameKey: v.string(),
    createdAt: v.number(),
    // Games this player tests unreleased content for (games:setTester).
    // The game asks after connecting and opens what its build holds back.
    testerGames: v.optional(v.array(v.string())),
    // The player hid their public player page (/wickets/players/<name>).
    profileHidden: v.optional(v.boolean()),
  })
    .index("by_player_id", ["playerId"])
    .index("by_auth_subject", ["authSubject"])
    .index("by_name_key", ["nameKey"]),
  // A player with no account, for one game, named by the server from word
  // lists (lib/hearken-online/names.js). Its playerId starts "g_".
  gamesGuests: defineTable({
    playerId: v.string(),
    game: v.string(),
    displayName: v.string(),
    createdAt: v.number(),
  }).index("by_player_id", ["playerId"]),
  gamesTokens: defineTable({
    tokenHash: v.string(),
    game: v.string(),
    playerId: v.string(),
    createdAt: v.number(),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_player_game", ["playerId", "game"]),
  gamesActivations: defineTable({
    game: v.string(),
    deviceCodeHash: v.string(),
    userCode: v.string(),
    status: v.union(v.literal("pending"), v.literal("claimed")),
    playerId: v.optional(v.string()),
    // The guest connecting, whose results move to the account.
    guestId: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_device_code", ["deviceCodeHash"])
    .index("by_user_code", ["userCode"])
    .index("by_expires_at", ["expiresAt"]),
  // One row per run a game accepted (or is working on): what makes a repeat
  // answer from the stored reply, and a copy count once.
  gamesRuns: defineTable({
    game: v.string(),
    key: v.string(),
    playerId: v.string(),
    kind: v.string(),
    claimedAt: v.number(),
    nonce: v.string(),
    done: v.boolean(),
    replyJson: v.optional(v.string()),
  }).index("by_game_key", ["game", "key"]),
  // What a game's handler keeps from verified runs: a JSON value under
  // (game, collection, key), ordered by `order` when it has one.
  gamesRecords: defineTable({
    game: v.string(),
    collection: v.string(),
    key: v.string(),
    playerId: v.optional(v.string()),
    order: v.optional(v.number()),
    value: v.any(),
    updatedAt: v.number(),
  })
    .index("by_key", ["game", "collection", "key"])
    .index("by_order", ["game", "collection", "order"])
    .index("by_player", ["playerId"]),
  // Synced files (convex/gamesSaves.ts): a sealed copy of a player's save
  // per game and file name, the last ten revisions.
  gamesSaves: defineTable({
    game: v.string(),
    playerId: v.string(),
    name: v.string(),
    revision: v.number(),
    format: v.number(),
    contentHash: v.string(),
    sizeBytes: v.number(),
    contentId: v.id("gamesSaveContent"),
    createdAt: v.number(),
  })
    .index("by_slot", ["game", "playerId", "name", "revision"])
    .index("by_player", ["playerId"]),
  gamesSaveContent: defineTable({
    playerId: v.string(),
    content: v.bytes(),
  }).index("by_player", ["playerId"]),
  buildNotificationSubscriptions: defineTable({
    endpoint: v.string(),
    expirationTime: v.optional(v.number()),
    keys: v.object({
      auth: v.string(),
      p256dh: v.string(),
    }),
    product: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_endpoint_product", ["endpoint", "product"]),
  siteCounters: defineTable({
    name: v.string(),
    count: v.number(),
    environmentKey: v.optional(v.string()),
    period: v.optional(v.union(v.literal("lifetime"), v.literal("daily"))),
    dateKey: v.optional(v.string()),
    updatedAt: v.optional(v.number()),
  }).index("by_name", ["name"]),

  // --- Music trivia roguelite ---

  // The question bank is NOT a table: convex/questionBank.ts imports the JSON
  // from data/trivia/questions/ directly into the server bundle, so answers
  // never leave the server and question edits ship with a normal deploy.

  // One immutable lineup per UTC date. The first daily start creates it in the
  // same transaction as the run; later starts reuse the indexed row, so a
  // deploy that adds or reorders candidates cannot change an aired episode.
  dailyEpisodes: defineTable({
    dateKey: v.string(),
    contentVersion: v.string(),
    rulesVersion: v.string(),
    seed: v.string(),
    mutatorKey: v.string(),
    candidates: v.array(
      v.object({
        questionId: v.string(),
        format: triviaQuestionFormat,
        clipId: v.optional(v.string()),
        choiceOrder: v.array(v.number()),
        // Full private content makes an aired lineup immutable across deploys.
        snapshot: v.optional(triviaQuestionSnapshot),
      }),
    ),
    createdAt: v.number(),
  }).index("by_date", ["dateKey"]),

  // playerKey is the anonymous client-generated key (guest play). When a player
  // signs in with Clerk, their Clerk subject is stored in authSubject on the
  // same row (claiming the guest's progress), and displayName is seeded from
  // their account. Aggregate stats live here so profile pages don't scan runs.
  triviaPlayers: defineTable({
    playerKey: v.string(),
    authSubject: v.optional(v.string()), // Clerk user id once signed in
    displayName: v.string(),
    createdAt: v.number(),
    lastSeenAt: v.number(),
    totalRuns: v.number(),
    bestScore: v.number(),
    // Snapshot of the run that set bestScore, shown on the all-time board.
    // Optional: rows predating the fields fall back to deepestRound/lastSeenAt.
    bestRunRound: v.optional(v.number()),
    bestRunAt: v.optional(v.number()),
    deepestRound: v.number(),
    totalCorrect: v.number(),
    totalAnswered: v.number(),
    // Story progress: tape ids from data/trivia/story.json, unlocked in
    // order. A set finaleCompletedAt switches the host to epilogue barks.
    tapesUnlocked: v.array(v.string()),
    finaleCompletedAt: v.optional(v.number()),
  })
    .index("by_authSubject", ["authSubject"])
    .index("by_playerKey", ["playerKey"])
    .index("by_displayName", ["displayName"])
    .index("by_bestScore", ["bestScore"]),

  // One row per run. The server picks and stores currentQuestionKey so the
  // client never sees answers ahead of time; askedQuestionKeys prevents
  // repeats within a run. dateKey/weekKey enable daily and weekly leaderboards.
  triviaRuns: defineTable({
    playerId: v.id("triviaPlayers"),
    seed: v.string(),
    // Optional for rows created before persisted daily episodes shipped.
    dailyEpisodeId: v.optional(v.id("dailyEpisodes")),
    contentVersion: v.optional(v.string()),
    rulesVersion: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("dead"), v.literal("abandoned")),
    isDaily: v.boolean(),
    // Daily broadcast condition (mutator), seeded from the date — identical
    // for every player that night. Free-play runs have none.
    mutatorKey: v.optional(v.string()),
    score: v.number(),
    round: v.number(),
    lives: v.number(),
    streak: v.number(),
    answeredInRound: v.number(),
    wrongInRound: v.number(),
    tapeDropped: v.boolean(),
    roundCategory: v.optional(v.string()), // theme of the current round

    // Anti-cheat: when the current question was served (server clock) and how
    // many answers came back implausibly fast. A flagged run is excluded from
    // public leaderboards (a bot answering in milliseconds can't rank).
    currentQuestionServedAt: v.optional(v.number()),
    fastAnswers: v.optional(v.number()),
    flagged: v.optional(v.boolean()),

    // Signal Boosts: modifiers holds owned boost keys. A non-null
    // pendingBoostOffer means the run is drafting (between rounds, no
    // current question); the offer persists so resume never re-rolls it.
    modifiers: v.array(v.string()),
    // Signal Strength: earned every 3rd consecutive correct answer (cap 3),
    // spent on the Producer's Whisper (eliminate one wrong choice).
    signalStrength: v.optional(v.number()),
    // Dead Air: once per run, losing the last life serves one redemption
    // question instead of ending the run. deadAirPending marks the current
    // question as that redemption; deadAirUsed means the chance is spent.
    deadAirUsed: v.optional(v.boolean()),
    deadAirPending: v.optional(v.boolean()),
    // Boss Calls: every 3rd completed round a named caller poses one bonus
    // question (no lives at stake). phase "question" answers via
    // answerBossCall; "reward" resolves via chooseBossReward, then the
    // normal boost draft follows.
    bossCall: v.optional(
      v.object({
        caller: v.string(), // "archivist" | "night-owl"
        questionKey: v.string(),
        servedAt: v.number(),
        phase: v.union(v.literal("question"), v.literal("reward")),
      }),
    ),
    pendingBoostOffer: v.optional(v.array(v.string())),
    boostCharges: v.optional(v.record(v.string(), v.number())),
    activeRoundBoost: v.optional(v.object({ key: v.string(), round: v.number() })),
    eliminatedChoices: v.optional(v.array(v.number())),
    // Which effect struck those choices out (labels differ client-side).
    eliminatedBy: v.optional(v.union(v.literal("static-filter"), v.literal("whisper"))),
    currentQuestionKey: v.optional(v.string()),
    askedQuestionKeys: v.array(v.string()),
    dateKey: v.string(),
    weekKey: v.string(),
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
  })
    .index("by_playerId", ["playerId"])
    .index("by_player_date", ["playerId", "dateKey"])
    .index("by_leaderboard", ["status", "score"])
    .index("by_daily_leaderboard", ["status", "isDaily", "dateKey", "score"])
    .index("by_weekly_leaderboard", ["status", "weekKey", "score"]),

  // Unlocks only — achievement definitions live in data/trivia/achievements.json.
  triviaAchievements: defineTable({
    playerId: v.id("triviaPlayers"),
    achievementKey: v.string(),
    unlockedAt: v.number(),
  }).index("by_player_achievement", ["playerId", "achievementKey"]),

  // --- Freight Fate online ---

  freightFateDrivers: defineTable({
    driverId: v.string(),
    displayName: v.string(),
    // The Clerk account (getUserIdentity().subject) that owns this driver.
    // One driver per account; the setup page provisions it after sign-in.
    // Optional so pre-existing prototype rows validate until they are reset.
    authSubject: v.optional(v.string()),
    // A guest: a driver with no account, made from the game, named by the
    // server from word lists (lib/hearken-online/names.js) so no name a
    // player typed reaches the board. Never has an authSubject; connecting an
    // account from the game either adopts the row or merges it into the
    // account's driver (convex/freightFateGuests.ts). Guests get no cloud
    // backups.
    guest: v.optional(v.boolean()),
    // public: listed on the live drivers board; unlisted: profile reachable
    // by URL only; private: nothing shown anywhere.
    visibility: v.union(v.literal("public"), v.literal("private"), v.literal("unlisted")),
    // Legacy single-token hash from before freightFateDeviceTokens. Still
    // accepted by every authenticated call so tokens pasted into games before
    // the computer list shipped keep working; new tokens are always device
    // rows, and the setup page can retire this one explicitly.
    driverTokenHash: v.optional(v.string()),
    // Set by the moderation force-rename; the setup page demands a fresh name
    // and provisionDriver clears it once one passes screening.
    needsRename: v.optional(v.boolean()),
    // Expanded public sharing requires an explicit, versioned renewal. Legacy
    // board consent never implies journal/profile consent.
    sharingConsentVersion: v.optional(v.number()),
    sharingConsentedAt: v.optional(v.number()),
    // The verified career selected by the most recent accepted meaningful
    // operation. Optional so existing accounts and old clients keep their
    // first-verified-slot behavior until the new protocol selects a career.
    publicSaveName: v.optional(v.string()),
    // The game build this driver last posted from ("v1.8.0",
    // "nightly-20260711", or "source-<version>" for source checkouts),
    // parsed from the game's User-Agent by the REST routes. Never public;
    // exists so moderation can tell which build a suspicious profile came
    // from. lastClientVersionAt is when that exact build was first reported.
    lastClientVersion: v.optional(v.string()),
    lastClientVersionAt: v.optional(v.number()),
    // Sticky tamper verdict from screening uploaded save blobs (see
    // lib/freight-fate-save-integrity.ts): "unsigned", "impossible_money",
    // "impossible_xp", or "unreadable". Set by uploadSave when a screen
    // fails; never cleared automatically — moderation clears it from the
    // dashboard after review. Never public.
    integrityFlag: v.optional(v.string()),
    integrityFlaggedAt: v.optional(v.number()),
    // When this driver last went OFF duty: the last heartbeat the server saw
    // before the sweep aged them off the board, or the moment the game signed
    // off. Written once per session end, never per beat, so the driver
    // directory can say "last on duty three days ago" without the heartbeat
    // ever touching this row. Absent until the first session ends under this
    // field; the directory reads that as "not seen on duty yet". Shown only
    // to the same audience as the on-duty listing (public, consented,
    // unflagged) -- it is a coarser version of what the board already says.
    lastOnDutyAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_driver_id", ["driverId"])
    .index("by_auth_subject", ["authSubject"])
    .index("by_last_on_duty", ["lastOnDutyAt"]),
  // One posting token per computer the player connects, so adding a laptop
  // never retires the desktop's sign-in (Freight Fate issue #64). Tokens
  // exist only as hashes; the plain token is shown once at issuance on the
  // setup page. Deleting a row is the revocation.
  freightFateDeviceTokens: defineTable({
    driverId: v.string(),
    tokenHash: v.string(),
    // Player-chosen computer name shown only to the owner on the setup page.
    label: v.string(),
    // Which physical computer this row belongs to, as the game reports it: an
    // opaque hash, never a hostname, since equality is all it is ever used
    // for. Activating again from the same computer REPLACES its row instead
    // of adding one -- without this the cap counted activations, so a tester
    // who unzips a build a week filled a ten-slot list with one PC
    // (armstrong445, 2026-08-15). Optional: a game build that does not send
    // one behaves exactly as before, a fresh row every time.
    machineKey: v.optional(v.string()),
    createdAt: v.number(),
    // Coarse (see DEVICE_TOKEN_USE_STAMP_MS): "which computer was this again"
    // freshness for the owner, not an audit log.
    lastUsedAt: v.optional(v.number()),
  })
    .index("by_driver_id", ["driverId"])
    .index("by_driver_token", ["driverId", "tokenHash"]),
  // A pending activation: the game holds the device code, the player confirms
  // the short user code on /activate. Deliberately has no lastPolledAt --
  // a write per poll is the one thing here that would move database I/O, so
  // polling reads and never writes.
  freightFateActivations: defineTable({
    deviceCodeHash: v.string(),
    userCode: v.string(),
    status: v.union(v.literal("pending"), v.literal("claimed")),
    // Set when the signed-in player claims the code.
    driverId: v.optional(v.string()),
    label: v.optional(v.string()),
    // Supplied by the game when it asks for the code, carried to the device
    // row when the activation is redeemed. See freightFateDeviceTokens.
    machineKey: v.optional(v.string()),
    // The guest driver connecting an account, proven by its token when the
    // game asked for the code. Claiming adopts it (no driver yet) or redeeming
    // merges it into the account's driver.
    guestDriverId: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_device_code", ["deviceCodeHash"])
    .index("by_user_code", ["userCode"])
    .index("by_expires_at", ["expiresAt"]),
  // What the "who's on duty" board DISPLAYS: one row per driver, holding the
  // status the board shows and nothing that ticks on its own. No history is
  // kept by design.
  //
  // Browsers subscribe to this table live, so what matters most about it is
  // what it does NOT contain: the heartbeat clock. A reactive query re-runs
  // for every subscriber whenever a document it read changes, so a row that
  // took a write every heartbeat would bill the board at
  // drivers x beats x viewers whether or not anything a reader could see had
  // moved. The clock lives in freightFatePresenceBeats instead, which the
  // live query never reads, and this row is written only when the DISPLAYED
  // status changes. Do not add a per-beat field here.
  freightFatePresence: defineTable({
    driverId: v.string(),
    activity: v.string(),
    detail: v.string(),
    // When activity/detail last actually changed. This is the only clock the
    // live board has, and it is what "updated N minutes ago" now measures --
    // a phrase that used to track the heartbeat and so read "just now"
    // forever, saying a truck had done something when it had only pinged.
    // Optional: rows written before the idle filter existed lack it until
    // their next beat stamps a baseline.
    changedAt: v.optional(v.number()),
    // Denormalized from freightFateDrivers at heartbeat time so the live
    // query is one index scan that never opens a driver row. Two reasons, and
    // the second is the load-bearing one: it keeps a fat driver document off
    // every re-execution, and it keeps unrelated driver edits (a rename, a
    // version stamp) from invalidating every subscriber's board.
    //
    // `listed` folds together public visibility, current sharing consent and
    // an unset integrity flag. Absent means "written before this existed" and
    // is read as NOT listed -- the next heartbeat stamps it, so an opted-in
    // driver is missing from the live board for at most one beat after
    // deploy, which is the safe direction to be wrong in.
    displayName: v.optional(v.string()),
    listed: v.optional(v.boolean()),
    // A guest driver (no account): shown, but with no profile to open.
    guest: v.optional(v.boolean()),
    // Legacy: the heartbeat clock used to live here. Kept optional so rows
    // written by the previous deploy still validate; nothing reads it.
    updatedAt: v.optional(v.number()),
  })
    .index("by_driver_id", ["driverId"])
    .index("by_changed", ["changedAt"])
    .index("by_updated", ["updatedAt"]),
  // The heartbeat clock, split out of freightFatePresence so that beating
  // costs nothing on the live board (see the note there). One row per driver,
  // rewritten every beat, read only by the server's authoritative presence
  // read and by the sweep that ages dropped drivers off the board.
  freightFatePresenceBeats: defineTable({
    driverId: v.string(),
    updatedAt: v.number(),
  })
    .index("by_driver_id", ["driverId"])
    .index("by_updated", ["updatedAt"]),
  // The drivers board and the driver directory, computed together at most
  // once a minute for the game's public reads (convex/freightFatePublicReads.ts).
  // One row, keyed "public". Every poller in the same minute reads this one
  // document, so the read cost tracks the clock, not the number of games.
  freightFatePublicSnapshots: defineTable({
    key: v.string(),
    asOf: v.number(),
    board: v.any(),
    directory: v.any(),
  }).index("by_key", ["key"]),
  // Cloud saves: one metadata row per uploaded revision, content bytes in a
  // separate table so listing revisions never reads the blobs. A "slot" is
  // (driverId, saveName) — the game has one local save file per profile name
  // and mirrors each to its own slot. Revisions are monotonic per slot; only
  // the newest few are kept (pruned inside the upload mutation).
  freightFateSaves: defineTable({
    driverId: v.string(),
    saveName: v.string(),
    revision: v.number(),
    // The game's SAVE_VERSION at upload time, so old clients can refuse a
    // save from a newer game instead of mangling it.
    saveVersion: v.number(),
    // sha256 hex of the content bytes, verified server-side at upload and
    // re-checked by the game after download.
    contentHash: v.string(),
    // Whether this revision carried the game's "changed outside the game"
    // mark. Only an unmarked revision can prove a later computer move (see
    // freightFateSaves.recordIntegrityObservation); revisions stored before
    // this was recorded prove nothing.
    integrityModified: v.optional(v.boolean()),
    sizeBytes: v.number(),
    // Short player-facing description ("Level 12, $48,300, in Chicago") the
    // game speaks when offering a restore; never parsed.
    summary: v.string(),
    contentId: v.id("freightFateSaveContent"),
    sig: v.optional(v.string()),
    keyId: v.optional(v.string()),
    signedAt: v.optional(v.string()),
    validatorVersion: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_slot", ["driverId", "saveName", "revision"])
    .index("by_driver", ["driverId"]),
  freightFateSaveContent: defineTable({
    driverId: v.string(),
    content: v.bytes(), // gzipped profile JSON, exactly as the game sent it
  }).index("by_driver", ["driverId"]),
  // Uploads rejected for self-contradicting arithmetic, kept so the verdict
  // can be reviewed. Screening used to brand the account and discard the
  // payload, which left the one production flag it raised impossible to audit
  // after the fact -- the career it accused looked entirely ordinary and the
  // evidence was gone. Moderation reads these by hand; nothing public does.
  // Pruned by freightFateSaves:pruneRejectedUploads past REJECTED_UPLOAD_TTL.
  freightFateRejectedUploads: defineTable({
    driverId: v.string(),
    reason: v.string(),
    saveName: v.string(),
    saveVersion: v.number(),
    contentHash: v.string(),
    content: v.bytes(), // gzipped profile JSON, exactly as the game sent it
    clientVersion: v.optional(v.string()),
    rejectedAt: v.number(),
  })
    .index("by_driver", ["driverId"])
    // Deduping a repeat payload used to collect every row this driver had,
    // each carrying a whole save, so the read cost of one rejection grew with
    // the number of rejections already stored. This index answers "have I
    // seen this exact payload" with a single row.
    .index("by_driver_content", ["driverId", "contentHash"])
    .index("by_rejected_at", ["rejectedAt"]),
  // A backup that PASSED the full validation gate while carrying the
  // client's own "changed outside the game" mark (integrity_modified). The
  // mark is raised by an honest copy to a second computer as readily as by a
  // save or memory edit, so a marked career keeps backing up until the
  // owner reviews it from the daily digest email. One row per career slot:
  // first and last marked backup, how many, and the latest marked payload.
  //
  // status: pending (backing up, waiting for the owner), accepted (the game
  // is told to clear its mark), declined (every backup of this slot is
  // refused and the driver is hidden from public surfaces), resolved (an
  // unmarked backup of the slot arrived, so the review is settled; the next
  // mark starts a new one). Rows from before review existed have no status
  // and read as pending. Pruned alongside rejected uploads on the same
  // review window, counted from the last marked backup.
  freightFateIntegrityObservations: defineTable({
    driverId: v.string(),
    saveName: v.string(),
    saveVersion: v.number(),
    contentHash: v.string(),
    clientVersion: v.optional(v.string()),
    firstObservedAt: v.number(),
    lastObservedAt: v.number(),
    observations: v.number(),
    status: v.optional(v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("resolved"),
    )),
    // The latest marked payload, gzipped exactly as the game sent it: what
    // the reviewer judges. Cleared once a decision is made.
    content: v.optional(v.bytes()),
    summary: v.optional(v.string()),
    // The last digest that listed this row; a row is listed again only when
    // a newer marked backup arrived after it.
    notifiedAt: v.optional(v.number()),
    decidedAt: v.optional(v.number()),
    // Accepted without the owner: the career proved it arrived as an exact
    // copy of an unmarked backup the server already stored. Listed once in
    // the next digest, with no links.
    autoAccepted: v.optional(v.boolean()),
    // Set when the latest backup failed a money or XP check: the backup is
    // stored but not published until the owner accepts (see
    // freightFateSaves.recordIntegrityObservation). An accepted hold keeps
    // publishing until a backup passes both checks and settles the review.
    heldReason: v.optional(v.string()),
    heldDetail: v.optional(v.string()),
  })
    .index("by_driver_slot", ["driverId", "saveName"])
    .index("by_status", ["status", "lastObservedAt"])
    .index("by_last_observed_at", ["lastObservedAt"]),
  freightFateDriverEvents: defineTable({
    driverId: v.string(),
    eventId: v.string(),
    eventType: v.string(),
    summary: v.string(),
    payloadVersion: v.optional(v.number()),
    payload: v.optional(v.any()),
    occurredAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_driver", ["driverId"])
    .index("by_driver_event", ["driverId", "eventId"])
    // One driver's history, newest first, without reading all of it: the
    // profile page shows twenty of these and a whole career's worth was
    // being read to find them.
    .index("by_driver_occurred", ["driverId", "occurredAt"])
    .index("by_occurred", ["occurredAt"]),
  freightFateAchievements: defineTable({
    driverId: v.string(),
    achievementKey: v.string(),
    // Event-posted achievements carry trusted event time and the legacy
    // display copy. Verified-save imports deliberately carry neither: the
    // save proves ownership, but not when the achievement was earned.
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    earnedAt: v.optional(v.number()),
    importSource: v.optional(v.literal("verified_save")),
    importedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_driver", ["driverId"])
    .index("by_driver_achievement", ["driverId", "achievementKey"])
    // Same reason as by_driver_occurred above: the profile shows the most
    // recent badges, not the whole shelf.
    .index("by_driver_earned", ["driverId", "earnedAt"])
    // The newspaper counts an achievement's holders without reading shelves.
    .index("by_achievement", ["achievementKey"]),
  // Stable operation IDs make meaningful-play selection idempotent even
  // after the save slot gains later revisions. These rows are account data,
  // not public events, and never feed the road journal.
  freightFateMeaningfulPlayOperations: defineTable({
    driverId: v.string(),
    operationId: v.string(),
    saveName: v.string(),
    occurredAt: v.number(),
    reason: v.union(
      v.literal("job_accepted"),
      v.literal("drive_started"),
      v.literal("delivery_completed"),
      v.literal("equipment_changed"),
      v.literal("business_changed"),
      v.literal("changed_save"),
    ),
    acceptedAt: v.number(),
  })
    .index("by_driver_operation", ["driverId", "operationId"])
    .index("by_driver_save_accepted", ["driverId", "saveName", "acceptedAt"]),
  freightFateProfileSnapshots: defineTable({
    driverId: v.string(),
    version: v.number(),
    saveName: v.optional(v.string()),
    businessStatus: v.optional(v.union(
      v.literal("company_driver"),
      v.literal("leased_owner_operator"),
      v.literal("independent_authority"),
    )),
    businessIdentity: v.optional(v.string()),
    carrierName: v.optional(v.string()),
    level: v.number(),
    careerTitle: v.string(),
    lastSavedCity: v.optional(v.string()),
    deliveries: v.number(),
    milesDriven: v.number(),
    reputation: v.number(),
    onTimeDeliveries: v.optional(v.number()),
    onTimeRate: v.optional(v.number()),
    damageFreeDeliveries: v.optional(v.number()),
    damageFreeRate: v.optional(v.number()),
    truckName: v.optional(v.string()),
    truckIsCarrierAssigned: v.optional(v.boolean()),
    employmentStatus: v.optional(v.string()),
    // The CDL is disqualified for life; the career is readable, not driven.
    careerEnded: v.optional(v.boolean()),
    // 1.9 career projection: lifetime career earnings (never the current
    // money balance — that is the game's published promise), badges earned
    // out of the game's catalog, endorsement labels in unlock order, and —
    // company drivers only — the carrier fleet tier.
    lifetimeEarnings: v.optional(v.number()),
    citiesVisited: v.optional(v.number()),
    statesVisited: v.optional(v.number()),
    // The cities behind those two counts, grouped by state, both in
    // alphabetical order. Absent until the career's next verified upload.
    visitedPlaces: v.optional(v.array(v.object({
      state: v.string(),
      cities: v.array(v.string()),
    }))),
    longestHaulMiles: v.optional(v.number()),
    safetyRecord: v.optional(v.object({
      citations: v.number(),
      seriousViolations: v.number(),
      majorOffenses: v.number(),
      outOfServiceOrders: v.optional(v.number()),
      crashes: v.optional(v.number()),
      fatigueEvents: v.number(),
      cargoClaims: v.optional(v.number()),
      preventableEquipmentDamage: v.optional(v.number()),
      carrierTerminations: v.number(),
      repossessions: v.number(),
    })),
    netWorth: v.optional(v.number()),
    netWorthComplete: v.optional(v.boolean()),
    badgesEarned: v.optional(v.number()),
    endorsements: v.optional(v.array(v.string())),
    fleetTier: v.optional(v.string()),
    capturedAt: v.number(),
    updatedAt: v.number(),
    sourceSaveName: v.optional(v.string()),
    sourceRevision: v.optional(v.number()),
    validatorVersion: v.optional(v.number()),
    meaningfulPlayedAt: v.optional(v.number()),
    // Reserved server-gated compatibility envelope. Current public queries
    // intentionally never return it until a later activation migration.
    future: v.optional(v.any()),
  }).index("by_driver", ["driverId"]),
  // --- Live dispatch (convex/freightFateDispatch.ts) ---
  //
  // A Dispatch player runs a carrier; Freight Fate players join it by invite
  // code and get routed by it. Nobody has to be online at the same time: the
  // carrier, every order and every truck's last known state live here.
  // Behind the FREIGHT_FATE_LIVE_DISPATCH flag; nothing public reads these.
  freightFateCarriers: defineTable({
    // Public handle the games pass around; never the Convex _id.
    carrierId: v.string(),
    // The dispatcher's driver (their orinks.net account). One carrier each.
    ownerDriverId: v.string(),
    name: v.string(),
    homeTerminal: v.string(),
    secondTerminal: v.optional(v.string()),
    // Eight characters, read aloud by the dispatcher, typed by the driver.
    inviteCode: v.string(),
    // Whether the night desk covers a member who has no switch of their own.
    nightDispatcherDefault: v.boolean(),
    // Where the night desk may send an empty truck: a lane with no origin
    // runs from anywhere. Set by the Dispatch desk.
    lanes: v.array(v.object({
      origin: v.optional(v.string()),
      destination: v.string(),
      cargo: v.optional(v.string()),
    })),
    createdAt: v.number(),
    updatedAt: v.number(),
    // A closed carrier keeps its row so a released driver can still be told
    // whose carrier ended; the owner may open a new one.
    closedAt: v.optional(v.number()),
  })
    .index("by_carrier_id", ["carrierId"])
    .index("by_owner", ["ownerDriverId"])
    .index("by_invite_code", ["inviteCode"]),
  // One row per driver per stint with a carrier. Leaving stamps leftAt and
  // keeps the row, so the desk can still name who ran a delivered load. A
  // driver has at most one row with no leftAt.
  freightFateCarrierMembers: defineTable({
    carrierId: v.string(),
    driverId: v.string(),
    joinedAt: v.number(),
    leftAt: v.optional(v.number()),
    // "left" (the driver), "released" (the desk), "carrier_closed".
    leftReason: v.optional(v.string()),
    standingRules: v.object({
      fuelChain: v.optional(v.string()),
      noNightDriving: v.optional(v.boolean()),
      // Spoken, in game time ("Friday"): the driver's own clock decides.
      homeBy: v.optional(v.string()),
    }),
    // The dispatcher's per-driver switch; absent follows the carrier default.
    nightDispatcher: v.optional(v.boolean()),
    // The driver's own switch: notes from this carrier are not delivered.
    notesMuted: v.optional(v.boolean()),
    // The truck's last known state, from the heartbeat. Kept after the
    // driver signs off so the desk can say "parked in Memphis, loaded for
    // Dallas". Written only when a field changes, never per beat.
    truck: v.optional(v.object({
      city: v.string(),
      nextWaypoint: v.optional(v.string()),
      // Hours-of-service time left, in game minutes.
      hosMinutesLeft: v.optional(v.number()),
      fuelPercent: v.optional(v.number()),
      cargo: v.optional(v.string()),
      loaded: v.boolean(),
    })),
    truckChangedAt: v.optional(v.number()),
    // When the night desk last offered this driver a load, so a declined
    // offer is not repeated on the next tick.
    lastNightOfferAt: v.optional(v.number()),
  })
    .index("by_driver", ["driverId", "leftAt"])
    .index("by_carrier", ["carrierId", "leftAt"]),
  // Desk to truck. Every order expires; nothing waits for a driver forever.
  freightFateDispatchOrders: defineTable({
    // Chosen by the sender so a retry is a no-op.
    orderId: v.string(),
    carrierId: v.string(),
    driverId: v.string(),
    kind: v.union(v.literal("load_offer"), v.literal("route"), v.literal("go_home"), v.literal("note")),
    // "desk" (the dispatcher) or "night_desk" (the cron).
    source: v.union(v.literal("desk"), v.literal("night_desk")),
    // Shape depends on kind; validated in freightFateDispatch.ts.
    payload: v.any(),
    createdAt: v.number(),
    // Real (wall-clock) time.
    expiresAt: v.number(),
    status: v.union(
      v.literal("open"),
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("lapsed"),
      v.literal("done"),
      v.literal("withdrawn"),
    ),
    answeredAt: v.optional(v.number()),
    closedAt: v.optional(v.number()),
  })
    .index("by_order_id", ["orderId"])
    .index("by_driver_status", ["driverId", "status"])
    .index("by_carrier_status", ["carrierId", "status"])
    .index("by_status_expires", ["status", "expiresAt"])
    .index("by_closed", ["closedAt"]),
  // Truck to desk, plus what the server itself tells the desk (an order
  // lapsed, the night desk sent someone out, a driver left).
  freightFateDispatchReplies: defineTable({
    replyId: v.string(),
    orderId: v.optional(v.string()),
    carrierId: v.string(),
    driverId: v.string(),
    kind: v.string(),
    source: v.union(v.literal("driver"), v.literal("server")),
    payload: v.any(),
    createdAt: v.number(),
    readAt: v.optional(v.number()),
  })
    .index("by_reply_id", ["replyId"])
    .index("by_carrier_read", ["carrierId", "readAt"])
    .index("by_driver", ["driverId"])
    .index("by_read", ["readAt"]),
  // Logs a Hearken game sent ahead of a problem report written on the web
  // form (convex/problemReports.ts). One row per link, gone once the report
  // is sent or a day has passed.
  problemReportDrafts: defineTable({
    code: v.string(),
    app: v.string(),
    version: v.string(),
    commit: v.optional(v.string()),
    os: v.string(),
    crashed: v.boolean(),
    details: v.optional(v.array(v.object({ name: v.string(), value: v.string() }))),
    logs: v.array(
      v.object({
        name: v.string(),
        storageId: v.id("_storage"),
        bytes: v.number(),
      }),
    ),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_created", ["createdAt"]),
  freightFateRateLimits: defineTable({
    key: v.string(),
    count: v.number(),
    windowStart: v.number(),
    updatedAt: v.number(),
    // by_window lets the cleanup cron find expired counters; without it the
    // table grows a row per driver per minute and is never emptied.
  })
    .index("by_key", ["key"])
    .index("by_window", ["windowStart"]),
  // Leftovers from the removed Mastodon sharing: kept in the schema only so
  // freightFateMastodonPurge can delete the rows. Drop both tables once
  // they are empty.
  freightFateMastodonApps: defineTable({
    instanceHost: v.string(),
    clientId: v.string(),
    clientSecret: v.string(),
    scopes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_host", ["instanceHost"]),
  freightFateMastodonLinks: defineTable({
    driverId: v.string(),
    instanceHost: v.string(),
    accessToken: v.string(),
    handle: v.string(),
    createdAt: v.number(),
    lastPostedAt: v.optional(v.number()),
    lastEventId: v.optional(v.string()),
  }).index("by_driver_id", ["driverId"]),
  // Radio stations players suggest for Freight Fate's dial. A suggestion is
  // stored only after its stream answered with audio the game can play and
  // it matched nothing already on the dial or already suggested
  // (freightFateStationVetting.ts). The owner accepts or declines each from
  // the daily station digest; accepted rows are the community station list
  // the game downloads (freightFateStations.listCommunityStations).
  // Declined rows stay so the same stream is not suggested again.
  freightFateStationSuggestions: defineTable({
    // Who suggested it, while it waits for review. Removed once the owner
    // accepts or declines it (freightFateStations.decide); the row stays so
    // the same stream is not suggested again.
    driverId: v.optional(v.string()),
    kind: v.union(v.literal("terrestrial"), v.literal("web")),
    name: v.string(),
    streamUrl: v.string(),
    // normalizeStreamUrl(streamUrl): what "the same stream" means here and
    // in the game.
    streamKey: v.string(),
    // What the probe heard: "mp3", "aac", "aac+", "ogg", "flac" or "hls".
    streamFormat: v.string(),
    // True while the check has never heard the stream: it did not answer the
    // suggestion's probe, and no nightly re-check has reached it since.
    streamUnheard: v.optional(v.boolean()),
    genre: v.optional(v.string()),
    note: v.optional(v.string()),
    // Terrestrial only, as the player gave them (normalized). The owner's
    // research fills in the transmitter below; until then the game plays an
    // accepted terrestrial station everywhere, the way it plays web radio.
    callSign: v.optional(v.string()),
    callSignBase: v.optional(v.string()),
    frequency: v.optional(v.string()),
    frequencyMhz: v.optional(v.number()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    // Where the transmitter stands. Filled in from the FCC licence when the
    // station is accepted (freightFateStationPlacement.ts), or by hand from
    // the dashboard. All three, or the station stays everywhere-on-the-dial.
    lat: v.optional(v.number()),
    lon: v.optional(v.number()),
    rangeMiles: v.optional(v.number()),
    // How the transmitter above was found: "fcc" read from the licence,
    // "not_found" when the FCC lists no such call sign (asked again weekly).
    // Unset means nobody has asked, or the row was placed by hand.
    placement: v.optional(v.union(v.literal("fcc"), v.literal("not_found"))),
    placementCheckedAt: v.optional(v.number()),
    // Whether the shipped catalog could be fetched to check for duplicates
    // when this was suggested; false means the owner should check by hand.
    catalogChecked: v.boolean(),
    clientVersion: v.optional(v.string()),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("declined")),
    createdAt: v.number(),
    notifiedAt: v.optional(v.number()),
    decidedAt: v.optional(v.number()),
    // The nightly re-check of accepted streams. A station that fails
    // STATION_DEAD_AFTER checks in a row leaves the list until it answers.
    lastCheckedAt: v.optional(v.number()),
    failedChecks: v.optional(v.number()),
  })
    .index("by_status", ["status", "createdAt"])
    .index("by_stream_key", ["streamKey"])
    .index("by_call_sign_base", ["callSignBase"])
    .index("by_driver_created", ["driverId", "createdAt"])
    .index("by_status_checked", ["status", "lastCheckedAt"]),
  // One row per batch of station suggestions the owner accepted, written in
  // the same mutation as the acceptance (freightFateStationNews.ts). The
  // site's What's New page turns each into an announcement. The station
  // facts are a copy taken at acceptance, so the announcement says what was
  // accepted even if the suggestion row changes later.
  freightFateStationNews: defineTable({
    createdAt: v.number(),
    stations: v.array(
      v.object({
        id: v.id("freightFateStationSuggestions"),
        name: v.string(),
        kind: v.union(v.literal("terrestrial"), v.literal("web")),
        callSign: v.optional(v.string()),
        frequency: v.optional(v.string()),
        city: v.optional(v.string()),
        state: v.optional(v.string()),
        genre: v.optional(v.string()),
      }),
    ),
  }).index("by_created", ["createdAt"]),
  // --- The driver newspaper (convex/freightFatePaper.ts) ---
  ...paperTables,
});
