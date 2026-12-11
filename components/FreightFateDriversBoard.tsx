import Link from "next/link";
import { FreightFateDriversBoardLive } from "@/components/FreightFateDriversBoardLive";
import { PageText } from "@/components/i18n/PageText";
import { presenceWords } from "@/lib/freight-fate-drivers-i18n";
import { getFreightFatePresenceBoardSnapshot } from "@/lib/freight-fate-online";
import { linkTo } from "@/lib/i18n/links";
import type { Locale } from "@/lib/i18n/locales";
import { getTranslator } from "@/lib/i18n/messages";

/** The "who's on duty" list, embedded on the Freight Fate page.
 *
 * Drivers opt in from the game (browser-confirmed identity, public
 * visibility chosen on the setup page); this only ever shows broad in-game
 * activity.
 *
 * The server renders the cached snapshot and hands it to the client half,
 * which keeps it exactly as-is until the browser has hydrated and then
 * watches the backend for changes. So the still frame is what a crawler
 * sees, what someone without JavaScript keeps, and what stays on screen if
 * the subscription never answers -- and nobody gets an empty section while a
 * socket opens.
 *
 * Three outcomes, deliberately kept apart:
 *
 * - Not configured (no Convex client): the section is omitted entirely. That
 *   is a property of the deployment, not of the request -- on a build without
 *   online presence the list genuinely does not exist, and saying so would be
 *   noise. The library logs it in production so a bad env var is not invisible.
 * - Unreachable: the heading stays and the paragraph explains. Most readers
 *   here navigate by heading, and a section that silently changes shape
 *   between loads sends them hunting for something that is not there.
 * - Reachable with nobody driving: its own wording, never the failure wording.
 *   An empty road is real information.
 */
export async function FreightFateDriversBoard({ locale = "en" }: { locale?: Locale } = {}) {
  const t = getTranslator(locale, "ff-board");
  let board = null;

  try {
    board = await getFreightFatePresenceBoardSnapshot();
  } catch {
    // Reachability failure, not a missing deployment: keep the section and say
    // so. No live region -- this is server-rendered, present at first paint,
    // and never changes while the page is open.
    return (
      <BoardSection heading={t("board.heading")}>
        <p>{t("board.unreachable")}</p>
      </BoardSection>
    );
  }

  if (!board) {
    return null;
  }

  const directory = linkTo(locale, "/freight-fate/drivers", t("board.directoryLink"));
  return (
    <BoardSection heading={t("board.heading")}>
      <PageText locale={locale} namespaces={["ff-board"]}>
        <FreightFateDriversBoardLive initial={board} words={locale === "en" ? undefined : presenceWords(locale)} />
      </PageText>
      <p>
        <Link href={directory.href}>{directory.label}</Link>
      </p>
    </BoardSection>
  );
}

/** The section, named so it is reachable from the landmarks view.
 *
 * Rendered here rather than through the shared Section component, which is a
 * bare unnamed <section> and so is not exposed as a landmark at all. Every
 * comparable block on this site (the updates feed, the download list, the
 * home status panel) names its own section for the same reason, and this is
 * the one whose contents move on their own.
 */
function BoardSection({ children, heading }: { children: React.ReactNode; heading: string }) {
  return (
    <section aria-labelledby="drivers-on-duty-heading" className="py-8">
      <h2 className="mb-4 text-2xl font-bold text-ink" id="drivers-on-duty-heading">
        {heading}
      </h2>
      <div className="prose prose-slate max-w-none prose-a:text-action prose-a:font-semibold prose-li:my-1">
        {children}
      </div>
    </section>
  );
}
