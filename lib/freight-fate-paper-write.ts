// Writing one piece: send the sheet, check the answer, and on a failed check
// send it back once with the reasons. A call that could not be made is not
// retried. Pure apart from `send`, so the retry rule is tested with a fake.
import {
  checkWriterPiece,
  parseWriterText,
  writerMessages,
  type WriterMessage,
  type WriterSheet,
} from "./freight-fate-paper-writer";

export type WrittenPiece =
  | { ok: true; paragraphs: string[]; attempts: 1 | 2 }
  | { ok: false; reasons: string[]; attempts: 0 | 1 | 2 };

export const WRITER_UNREACHABLE = "The writer could not be reached.";

/**
 * `send` returns the model's text, or null when the call could not be made
 * or failed. A passing answer's paragraphs still hold the sheet's tags.
 */
export async function writePiece(
  sheet: WriterSheet,
  send: (messages: WriterMessage[]) => Promise<string | null>,
  catalogWords: ReadonlySet<string>,
): Promise<WrittenPiece> {
  const first = await send(writerMessages(sheet));
  if (first === null) return { ok: false, reasons: [WRITER_UNREACHABLE], attempts: 0 };
  const firstParagraphs = parseWriterText(first);
  const firstCheck = checkWriterPiece(sheet, firstParagraphs, { catalogWords });
  if (firstCheck.ok) return { ok: true, paragraphs: firstParagraphs, attempts: 1 };

  const second = await send(writerMessages(sheet, { draft: first, reasons: firstCheck.reasons }));
  if (second === null) return { ok: false, reasons: [WRITER_UNREACHABLE], attempts: 1 };
  const secondParagraphs = parseWriterText(second);
  const secondCheck = checkWriterPiece(sheet, secondParagraphs, { catalogWords });
  if (secondCheck.ok) return { ok: true, paragraphs: secondParagraphs, attempts: 2 };
  return { ok: false, reasons: secondCheck.reasons, attempts: 2 };
}
