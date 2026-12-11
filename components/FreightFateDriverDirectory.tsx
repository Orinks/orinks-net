import Link from "next/link";
import type { ReactNode } from "react";
import { presenceLine } from "@/lib/freight-fate-drivers-i18n";
import { getFreightFateDriverDirectorySnapshot } from "@/lib/freight-fate-online";
import {
  lastOnDutyPhrase,
  normalizeFreightFateDisplayName,
  type FreightFateDirectoryDriver,
} from "@/lib/freight-fate-presence";
import { sentenceJoiner } from "@/lib/freight-fate-presence-text";
import { langTag, type Locale } from "@/lib/i18n/locales";
import { getTranslator, type Translator } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/i18n/pages";

/** Every driver with a public profile, on duty or not.
 *
 * The drivers list on the Freight Fate page answers "who is out right now";
 * this answers "who is there at all, and when did I last miss them". Drivers
 * on duty come first, then everyone else by how recently they went off duty,
 * the order the backend sends. No live half: a directory does not reshuffle
 * under a reader, and the "last on duty" ages are all measured from the one
 * moment the snapshot was taken, so a cached page stays true to itself.
 *
 * Same three outcomes as the board, kept apart the same way: not configured
 * is a property of the deployment and says nothing; unreachable keeps the
 * heading and explains; reachable with nobody listed has its own wording.
 */
export async function FreightFateDriverDirectory({ locale = "en" }: { locale?: Locale } = {}) {
  const t = getTranslator(locale, "ff-drivers");
  const b = getTranslator(locale, "ff-board");
  let directory = null;

  try {
    directory = await getFreightFateDriverDirectorySnapshot();
  } catch {
    return <p>{t("directory.unreachable")}</p>;
  }

  if (!directory) {
    return <p>{t("directory.notAvailable")}</p>;
  }

  const rows = directory.drivers.map((driver) => ({
    ...driver,
    displayName: normalizeFreightFateDisplayName(driver.displayName),
  }));

  if (rows.length === 0) {
    return <p>{t("directory.empty")}</p>;
  }

  const onDuty = rows.filter((driver) => driver.onDuty).length;
  const shared = spokenTwice(rows);

  return (
    <>
      <p>{countPhrase(t, rows.length, onDuty, directory.complete !== false)}</p>
      <ul aria-label={t("directory.listLabel")}>
        {rows.map((driver) => (
          <li key={driver.driverId}>
            <Link
              href={localeHref(locale, `/freight-fate/drivers/${driver.driverId}`).href}
              // Heard out of context in a list of links, a bare name gives no
              // clue it leads anywhere; the visible text stays a leading
              // substring so saying what is on screen still works. Two rows
              // that sound the same carry the tail of the driver's own id.
              aria-label={
                (shared.get(driver.displayName.toLocaleLowerCase("en-US")) ?? 0) > 1
                  ? b("board.profileLabelWithId", { name: driver.displayName, id: driver.driverId.slice(-4) })
                  : b("board.profileLabel", { name: driver.displayName })
              }
            >
              {driver.displayName}
            </Link>
            {locale === "en" ? `: ${statusLine(driver, directory.asOf)}` : translatedStatus(b, driver, directory.asOf)}
          </li>
        ))}
      </ul>
    </>
  );
}

function countPhrase(t: Translator<"ff-drivers">, total: number, onDuty: number, complete: boolean) {
  const profiles = complete
    ? t.plural("directory.profiles", total)
    : t.plural("directory.profilesMore", total);
  const duty = onDuty === 0 ? t("directory.noneOnDuty") : t.plural("directory.onDuty", onDuty);
  return `${profiles}${sentenceJoiner(t.lang)}${duty}`;
}

/** `statusLine` on a translated page: the game's line rebuilt in the page's
 * language, or kept as sent and marked English when it cannot be. */
function translatedStatus(t: Translator<"ff-board">, driver: FreightFateDirectoryDriver, asOf: number): ReactNode {
  const join = sentenceJoiner(t.lang);
  const after = t("board.afterName");
  if (!driver.onDuty) {
    return `${after}${lastOnDutyPhrase(driver.lastOnDutyAt, asOf, {
      lang: langTag(t.locale),
      notSeen: t("presence.notSeen"),
      underHour: t("presence.lastUnderHour"),
      ago: t("presence.lastAgo"),
    })}`;
  }
  const activity = (driver.activity ?? "").trim();
  if (!activity) return `${after}${t("presence.onDuty")}`;
  const line = presenceLine(t.locale, activity, "");
  if (line !== null) return `${after}${t("presence.onDuty")}${join}${line}`;
  return <>{`${after}${t("presence.onDuty")}${join}`}<span lang="en">{sentence(activity)}</span></>;
}

/** What a row says after the name: on duty and doing what, or when they
 * were last on duty. */
export function statusLine(driver: FreightFateDirectoryDriver, asOf: number) {
  if (driver.onDuty) {
    const activity = sentence(driver.activity ?? "");
    return activity ? `On duty. ${activity}` : "On duty.";
  }
  return lastOnDutyPhrase(driver.lastOnDutyAt, asOf);
}

function sentence(text: string) {
  const trimmed = text.trim();
  if (!trimmed) {
    return "";
  }
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Names two rows would say identically (see the drivers list for why only
 * a moderated, masked name can collide). */
function spokenTwice(rows: FreightFateDirectoryDriver[]) {
  const seen = new Map<string, number>();
  for (const driver of rows) {
    const key = driver.displayName.toLocaleLowerCase("en-US");
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return seen;
}
