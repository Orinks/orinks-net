/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accountDeletion from "../accountDeletion.js";
import type * as boosts from "../boosts.js";
import type * as connect from "../connect.js";
import type * as crons from "../crons.js";
import type * as freightFate from "../freightFate.js";
import type * as freightFateActivation from "../freightFateActivation.js";
import type * as freightFateAdmin from "../freightFateAdmin.js";
import type * as freightFateDispatch from "../freightFateDispatch.js";
import type * as freightFateDispatchTruck from "../freightFateDispatchTruck.js";
import type * as freightFateGuests from "../freightFateGuests.js";
import type * as freightFateMastodonPurge from "../freightFateMastodonPurge.js";
import type * as freightFateMeaningfulPlay from "../freightFateMeaningfulPlay.js";
import type * as freightFatePaper from "../freightFatePaper.js";
import type * as freightFatePaperSchema from "../freightFatePaperSchema.js";
import type * as freightFatePaperStandings from "../freightFatePaperStandings.js";
import type * as freightFatePaperWeekly from "../freightFatePaperWeekly.js";
import type * as freightFatePaperWriter from "../freightFatePaperWriter.js";
import type * as freightFateProfileAchievements from "../freightFateProfileAchievements.js";
import type * as freightFateProfileCatalog from "../freightFateProfileCatalog.js";
import type * as freightFateProfileMigration from "../freightFateProfileMigration.js";
import type * as freightFateProfileMigrationData from "../freightFateProfileMigrationData.js";
import type * as freightFateProfileProjection from "../freightFateProfileProjection.js";
import type * as freightFatePublicReads from "../freightFatePublicReads.js";
import type * as freightFateRateLimit from "../freightFateRateLimit.js";
import type * as freightFateRequest from "../freightFateRequest.js";
import type * as freightFateReview from "../freightFateReview.js";
import type * as freightFateReviewDigest from "../freightFateReviewDigest.js";
import type * as freightFateSaveActions from "../freightFateSaveActions.js";
import type * as freightFateSaves from "../freightFateSaves.js";
import type * as freightFateSharedProfileSigning from "../freightFateSharedProfileSigning.js";
import type * as freightFateSharedProfileValidation from "../freightFateSharedProfileValidation.js";
import type * as freightFateStationAdmin from "../freightFateStationAdmin.js";
import type * as freightFateStationNews from "../freightFateStationNews.js";
import type * as freightFateStationPlacement from "../freightFateStationPlacement.js";
import type * as freightFateStationRules from "../freightFateStationRules.js";
import type * as freightFateStationVetting from "../freightFateStationVetting.js";
import type * as freightFateStations from "../freightFateStations.js";
import type * as games from "../games.js";
import type * as gamesModeration from "../gamesModeration.js";
import type * as gamesSaves from "../gamesSaves.js";
import type * as http from "../http.js";
import type * as moderation from "../moderation.js";
import type * as mutators from "../mutators.js";
import type * as notifications from "../notifications.js";
import type * as problemReports from "../problemReports.js";
import type * as questionBank from "../questionBank.js";
import type * as questionClipValidation from "../questionClipValidation.js";
import type * as questionTypes from "../questionTypes.js";
import type * as trivia from "../trivia.js";
import type * as triviaActiveRun from "../triviaActiveRun.js";
import type * as triviaDailyEpisodes from "../triviaDailyEpisodes.js";
import type * as triviaDeterminism from "../triviaDeterminism.js";
import type * as triviaEpisodePlanner from "../triviaEpisodePlanner.js";
import type * as triviaRunRecovery from "../triviaRunRecovery.js";
import type * as triviaRuntime from "../triviaRuntime.js";
import type * as triviaSelection from "../triviaSelection.js";
import type * as triviaStartHandlers from "../triviaStartHandlers.js";
import type * as triviaStoryBeats from "../triviaStoryBeats.js";
import type * as triviaStoryHandler from "../triviaStoryHandler.js";
import type * as triviaVersions from "../triviaVersions.js";
import type * as turnstile from "../turnstile.js";
import type * as visits from "../visits.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accountDeletion: typeof accountDeletion;
  boosts: typeof boosts;
  connect: typeof connect;
  crons: typeof crons;
  freightFate: typeof freightFate;
  freightFateActivation: typeof freightFateActivation;
  freightFateAdmin: typeof freightFateAdmin;
  freightFateDispatch: typeof freightFateDispatch;
  freightFateDispatchTruck: typeof freightFateDispatchTruck;
  freightFateGuests: typeof freightFateGuests;
  freightFateMastodonPurge: typeof freightFateMastodonPurge;
  freightFateMeaningfulPlay: typeof freightFateMeaningfulPlay;
  freightFatePaper: typeof freightFatePaper;
  freightFatePaperSchema: typeof freightFatePaperSchema;
  freightFatePaperStandings: typeof freightFatePaperStandings;
  freightFatePaperWeekly: typeof freightFatePaperWeekly;
  freightFatePaperWriter: typeof freightFatePaperWriter;
  freightFateProfileAchievements: typeof freightFateProfileAchievements;
  freightFateProfileCatalog: typeof freightFateProfileCatalog;
  freightFateProfileMigration: typeof freightFateProfileMigration;
  freightFateProfileMigrationData: typeof freightFateProfileMigrationData;
  freightFateProfileProjection: typeof freightFateProfileProjection;
  freightFatePublicReads: typeof freightFatePublicReads;
  freightFateRateLimit: typeof freightFateRateLimit;
  freightFateRequest: typeof freightFateRequest;
  freightFateReview: typeof freightFateReview;
  freightFateReviewDigest: typeof freightFateReviewDigest;
  freightFateSaveActions: typeof freightFateSaveActions;
  freightFateSaves: typeof freightFateSaves;
  freightFateSharedProfileSigning: typeof freightFateSharedProfileSigning;
  freightFateSharedProfileValidation: typeof freightFateSharedProfileValidation;
  freightFateStationAdmin: typeof freightFateStationAdmin;
  freightFateStationNews: typeof freightFateStationNews;
  freightFateStationPlacement: typeof freightFateStationPlacement;
  freightFateStationRules: typeof freightFateStationRules;
  freightFateStationVetting: typeof freightFateStationVetting;
  freightFateStations: typeof freightFateStations;
  games: typeof games;
  gamesModeration: typeof gamesModeration;
  gamesSaves: typeof gamesSaves;
  http: typeof http;
  moderation: typeof moderation;
  mutators: typeof mutators;
  notifications: typeof notifications;
  problemReports: typeof problemReports;
  questionBank: typeof questionBank;
  questionClipValidation: typeof questionClipValidation;
  questionTypes: typeof questionTypes;
  trivia: typeof trivia;
  triviaActiveRun: typeof triviaActiveRun;
  triviaDailyEpisodes: typeof triviaDailyEpisodes;
  triviaDeterminism: typeof triviaDeterminism;
  triviaEpisodePlanner: typeof triviaEpisodePlanner;
  triviaRunRecovery: typeof triviaRunRecovery;
  triviaRuntime: typeof triviaRuntime;
  triviaSelection: typeof triviaSelection;
  triviaStartHandlers: typeof triviaStartHandlers;
  triviaStoryBeats: typeof triviaStoryBeats;
  triviaStoryHandler: typeof triviaStoryHandler;
  triviaVersions: typeof triviaVersions;
  turnstile: typeof turnstile;
  visits: typeof visits;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
