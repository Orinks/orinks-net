// Which stored writers' pieces print over the plain articles, decided on
// every read. A piece prints only while its sheet is unchanged and every
// driver it names is still nameable; otherwise the plain article comes back.
// Pure, so the backend's renderEdition and the tests share it.
import type { StoredPaperEdition } from "./freight-fate-paper";
import type { RenderedArticle } from "./freight-fate-paper-articles";
import { buildPaperSheets } from "./freight-fate-paper-sheets";
import { PAPER_WRITERS, sheetFingerprint } from "./freight-fate-paper-writer";

/** One stored piece, as the backend keeps it (freightFatePaperPieces). */
export type StoredPaperPiece = {
  article: string;
  writer: string;
  state: "written" | "failed";
  /** For a written piece, the text with {@driverId} markers. */
  paragraphs: string[];
  driverIds: string[];
  reasons: string[];
  fingerprint: string;
  pulled: boolean;
};

export type PaperTrialState = "printed" | "failed" | "stale" | "pulled";

export type PaperPrintOptions = {
  /** The writer setting is `on`, or `preview` and the reader is the games admin. */
  print: boolean;
  /** The reader is the games admin: the answer carries `trial`. */
  admin: boolean;
};

type EditionWithArticles = { articles: RenderedArticle[] };

function writerName(piece: StoredPaperPiece) {
  return PAPER_WRITERS.writers[piece.writer]?.name
    ?? PAPER_WRITERS.writers[PAPER_WRITERS.pieces[piece.article]?.writer]?.name
    ?? piece.writer;
}

/**
 * The rendered edition with the pieces that print laid over its plain
 * articles, From the Porch added when it prints, and `disclosure` when any
 * piece prints. With options.admin, each article a piece was written for
 * carries `trial`.
 */
export function applyPaperPieces<T extends EditionWithArticles>(
  rendered: T,
  edition: StoredPaperEdition,
  names: ReadonlyMap<string, string>,
  pieces: StoredPaperPiece[],
  options: PaperPrintOptions,
): T & { disclosure?: string; disclosureTitle?: string } {
  if (pieces.length === 0 || (!options.print && !options.admin)) return rendered;
  const fingerprints = new Map(buildPaperSheets(edition, names)
    .map(({ sheet }) => [sheet.article, sheetFingerprint(sheet)]));
  const articles = [...rendered.articles];
  let printedAny = false;

  for (const piece of pieces) {
    const writer = writerName(piece);
    const fresh = fingerprints.get(piece.article) === piece.fingerprint
      && piece.driverIds.every((driverId) => names.has(driverId));
    const state: PaperTrialState = piece.pulled ? "pulled"
      : piece.state === "failed" ? "failed"
        : fresh ? "printed" : "stale";
    const prints = state === "printed" && options.print;
    const drivers = (ids: string[]) => ids.filter((id) => names.has(id))
      .map((driverId) => ({ driverId, displayName: names.get(driverId)! }));

    if (piece.article === "opinion") {
      if (prints) {
        printedAny = true;
        articles.push({
          key: "opinion", section: "opinion", paragraphs: piece.paragraphs, drivers: drivers(piece.driverIds),
          absorbs: [], byline: writer, ...(options.admin ? { trial: { writer, state } } : {}),
        });
      } else if (options.admin && state !== "printed") {
        articles.push({
          key: "opinion", section: "opinion", paragraphs: [], drivers: [], absorbs: [],
          trial: { writer, state, ...(state === "failed" ? { reasons: piece.reasons } : {}) },
        });
      }
      continue;
    }

    const index = articles.findIndex((article) => article.key === piece.article);
    if (index < 0) continue;
    const plain = articles[index];
    if (prints) {
      printedAny = true;
      const known = new Set(plain.drivers.map((driver) => driver.driverId));
      articles[index] = {
        ...plain,
        paragraphs: piece.paragraphs,
        // The plain article's drivers stay, so its paragraphs can be drawn
        // under the piece on the preview page.
        drivers: [...plain.drivers, ...drivers(piece.driverIds).filter((driver) => !known.has(driver.driverId))],
        byline: writer,
        ...(options.admin ? { trial: { writer, state, plain: plain.paragraphs } } : {}),
      };
    } else if (options.admin && state !== "printed") {
      articles[index] = {
        ...plain,
        trial: { writer, state, ...(state === "failed" ? { reasons: piece.reasons } : {}) },
      };
    }
  }

  return {
    ...rendered,
    articles,
    ...(printedAny ? { disclosure: PAPER_WRITERS.disclosure, disclosureTitle: PAPER_WRITERS.disclosure_title } : {}),
  };
}
