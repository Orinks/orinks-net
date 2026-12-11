import english from "@/messages/en/wickets.json";

// The hide switch's text. The page picks these keys for its language and
// hands them to the client component; it shows English without them.
export const HIDE_KEYS = ["hide.title", "hide.label", "hide.signIn", "hide.failed"] as const;
export type HideText = Record<(typeof HIDE_KEYS)[number], string>;
export const ENGLISH_HIDE_TEXT = Object.fromEntries(HIDE_KEYS.map((key) => [key, english[key]])) as HideText;
