"use client";

import { usePageT, type PageTranslator } from "@/components/i18n/PageMessages";
import englishStations from "@/messages/en/stations.json";

// The station form's text, in the page's language (the `stations`
// namespace, handed over by <PageText>). With no provider, as on the English
// page and the review page, it is English.

export type StationText = PageTranslator<keyof typeof englishStations & string>;

export function useStationText(): StationText {
  return usePageT("stations", englishStations);
}

/**
 * A message the server sent for a reason code, in the page's language. The
 * English is the server's own (convex/freightFateStationRules.ts); a reason
 * the page has no line for is shown as the server sent it.
 */
export function reasonText(t: StationText, prefix: "refusal" | "outcome", reason: string, fallback: string) {
  const key = `${prefix}.${reason}`;
  return key in englishStations ? t(key as keyof typeof englishStations & string) : fallback;
}

/** What the server said once a suggestion was taken, in the page's language. */
export function sentText(t: StationText, message: string) {
  if (message === englishStations["sent.checked"]) return t("sent.checked");
  if (message === englishStations["sent.unheard"]) return t("sent.unheard");
  return message;
}

/**
 * Why a preview would not play, as the preview route said it
 * (app/api/freight-fate/stations/preview), in the page's language. Anything
 * the route has not said before comes through as it was sent.
 */
export function previewProblem(t: StationText, problem: string): string {
  let match = /^the station's server answered with error (\d+)$/.exec(problem);
  if (match) return t("preview.serverError", { code: match[1] });
  if (problem === "the station's server did not answer") return t("preview.serverSilent");
  if (problem === "the station's playlist could not be read") return t("preview.playlistUnreadable");
  if (problem === "the station's server sent something instead of audio") return t("preview.notAudioUnknown");
  match = /^the station's server sent (.+) instead of audio$/.exec(problem);
  if (match) return t("preview.notAudio", { type: match[1] });
  return problem;
}
