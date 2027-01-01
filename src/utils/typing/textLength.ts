import type { PreparedText } from '@/types/typingTypes';

/** A letter or a digit, in any script: what makes a run of text a word. */
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

/** How long a text is: what `TextLength` shows. */
export interface TextLengthCount {
	/** The words: runs of text holding a letter or a digit. */
	words: number;
	/** Every character to type, spaces and line breaks included. */
	characters: number;
}

/**
 * How long a text is, as it's typed (plan 9.3g; owner, 2026-12-22): its
 * prepared form, not the backend's own counts, so what relaxed typography
 * expands (`œ` typed as `oe`) counts as typed.
 *
 * Characters are every grapheme, spaces and breaks included: each is a key.
 * Words are the prepared text's words that hold a letter or a digit:
 * French puts a space before `:`, and a dash can stand between spaces, so
 * `mot :` is two runs of text but one word.
 *
 * @param prepared - The text, as `prepareText()` gives it.
 * @returns Its words and characters.
 * @example
 *   textLength(prepareText(
 *     [{ text: 'Le chat dit : non.', breakAfter: 'end' }],
 *     'exact'
 *   ))
 *   // { words: 4, characters: 18 }
 */
export function textLength(prepared: PreparedText): TextLengthCount {
	const words = prepared.words.filter(({ start, end }) =>
		prepared.graphemes
			.slice(start, end)
			.some((grapheme) => WORD_CHARACTER.test(grapheme))
	).length;
	return { words, characters: prepared.graphemes.length };
}

/**
 * How many chunks a drill's text has (plan 12.5f; owner: "chunks instead of
 * words for drill since its just a mesh of chars"): every group between
 * spaces and line breaks, one of marks alone included (`()` is a chunk,
 * though no word).
 *
 * @param prepared - The text, as `prepareText()` gives it.
 * @returns Its chunks.
 * @example
 *   chunkCount(prepareText(
 *     [{ text: '(a) () d[f]', breakAfter: 'end' }],
 *     'exact'
 *   ))
 *   // 3
 */
export function chunkCount(prepared: PreparedText): number {
	return prepared.words.length;
}
