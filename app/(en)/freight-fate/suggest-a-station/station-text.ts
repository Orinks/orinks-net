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
 * English is the server's own (convex/freightFateStationRules.ts). A reason
 * the page has no line for gives null: the caller shows the server's English,
 * marked as English.
 */
export function reasonText(t: StationText, prefix: "refusal" | "outcome", reason: string): string | null {
  const key = `${prefix}.${reason}`;
  return key in englishStations ? t(key as keyof typeof englishStations & string) : null;
}

/** What the server said once a suggestion was taken, in the page's language, or null. */
export function sentText(t: StationText, message: string): string | null {
  if (message === englishStations["sent.checked"]) return t("sent.checked");
  if (message === englishStations["sent.unheard"]) return t("sent.unheard");
  return null;
}

/**
 * Why a preview would not play, as the preview route said it
 * (app/api/freight-fate/stations/preview), in the page's language. Anything
 * the route has not said before gives null, and the page says only that the
 * station didn't play: an English reason inside a translated sentence would
 * be read in the wrong voice.
 */
export function previewProblem(t: StationText, problem: string): string | null {
  let match = /^the station's server answered with error (\d+)$/.exec(problem);
  if (match) return t("preview.serverError", { code: match[1] });
  if (problem === "the station's server did not answer") return t("preview.serverSilent");
  if (problem === "the station's playlist could not be read") return t("preview.playlistUnreadable");
  if (problem === "the station's server sent something instead of audio") return t("preview.notAudioUnknown");
  match = /^the station's server sent (.+) instead of audio$/.exec(problem);
  if (match) return t("preview.notAudio", { type: match[1] });
  return null;
}
