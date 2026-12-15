/**
 * Turns a text from the backend into what the visitor types (plan 8.2). Pure
 * functions: no DOM, no React, no clock.
 */

import type {
	BreakKind,
	PreparedText,
	TextBreak,
	TextSegment,
	WordSpan,
} from '@/types/typingTypes';

/**
 * Characters a text can carry that nobody can see or type: the soft hyphen,
 * the zero-width space, the left-to-right and right-to-left marks, the word
 * joiner and the byte order mark. Each would be a character of its own to
 * type. The zero-width joiner stays: it makes an emoji family one character.
 */
const INVISIBLE = /[\u00ad\u200b\u200e\u200f\u2060\ufeff]/g;

/**
 * The no-break spaces of French typography: before `:` and inside « »
 * (U+00A0), and the narrow one before `; ! ?` (U+202F).
 */
const NO_BREAK_SPACE = /[\u00a0\u202f]/;

/** A run of whitespace. JavaScript's `\s` includes the no-break spaces. */
const WHITESPACE_RUN = /\s+/g;

/**
 * Cleans one segment's text before it is typed. In this order:
 * 1. removes the invisible characters (`INVISIBLE`), first, so one between a
 *    letter and its accent can't keep them apart in step 2;
 * 2. Unicode normalization (NFC): an "é" sent as "e" and a combining accent
 *    becomes the single "é", so both match the same key;
 * 3. turns each run of whitespace into one character: the no-break space if
 *    the run has one (French "mot :" keeps it), otherwise a plain space;
 * 4. trims both ends.
 *
 * @param text - A segment's text as the backend sent it.
 * @returns The cleaned text, e.g. `'mot\u00a0:'` for `'mot \u00a0 : '`;
 *   `''` for whitespace only.
 */
export function cleanSegmentText(text: string): string {
	return (
		text
			.replace(INVISIBLE, '')
			.normalize('NFC')
			// a plain `\s+` → ' ' would erase the no-break spaces too
			.replace(WHITESPACE_RUN, (run) => run.match(NO_BREAK_SPACE)?.[0] ?? ' ')
			.trim()
	);
}

/**
 * Splits a text into graphemes, the characters a reader sees: an "é", a flag
 * or an emoji family is one, however many code points it takes. One instance
 * for every call: making one costs more than using it.
 */
const GRAPHEMES = new Intl.Segmenter('und', { granularity: 'grapheme' });

/** The grapheme a break is typed as: Enter. */
const BREAK = '\n';

/** A grapheme between words: a space, a no-break space or a break. */
const SEPARATOR = /^\s$/;

/**
 * Finds the words: each run of graphemes that aren't separators.
 *
 * @param graphemes - The prepared text's graphemes.
 * @returns Each word's span, in order: `[{ start: 0, end: 2 }, …]` for
 *   "to be".
 */
function findWords(graphemes: readonly string[]): WordSpan[] {
	const words: WordSpan[] = [];
	// where the word being read started, or -1 between words
	let start = -1;

	graphemes.forEach((grapheme, index) => {
		const isSeparator = SEPARATOR.test(grapheme);
		if (!isSeparator && start === -1) start = index;
		if (isSeparator && start !== -1) {
			words.push({ start, end: index });
			start = -1;
		}
	});
	// a text that ends inside a word
	if (start !== -1) words.push({ start, end: graphemes.length });

	return words;
}

/**
 * Prepares a text to be typed (plan 8.2b). Each segment is cleaned
 * (`cleanSegmentText`) and split into graphemes; the segments are joined
 * with a break (`\n`, typed with Enter), each recorded with its kind. Unusual
 * input, decided here:
 * - an empty segment (nothing left once cleaned) is dropped, and the break
 *   before it becomes a paragraph break: a blank line between stanzas;
 * - the last segment's break is dropped: a text never ends on a break;
 * - `'end'` before the last segment is a data mistake: it becomes a
 *   paragraph break, so the two texts stay apart;
 * - no segments, or only empty ones, give an empty text.
 *
 * @param segments - The text's segments, as the backend gives them.
 * @returns Its graphemes, breaks and words.
 */
export function prepareText(segments: readonly TextSegment[]): PreparedText {
	const graphemes: string[] = [];
	const breaks: TextBreak[] = [];
	// the break that goes before the next segment with text, if any
	let pending: BreakKind | null = null;

	for (const { text, breakAfter } of segments) {
		const cleaned = cleanSegmentText(text);

		// an empty segment is a blank line (one at the start adds nothing)
		if (cleaned === '') {
			if (pending !== null) pending = 'paragraph';
			continue;
		}

		if (pending !== null) {
			breaks.push({ index: graphemes.length, kind: pending });
			graphemes.push(BREAK);
		}
		for (const { segment } of GRAPHEMES.segment(cleaned)) {
			graphemes.push(segment);
		}
		pending = breakAfter === 'end' ? 'paragraph' : breakAfter;
	}

	return { graphemes, breaks, words: findWords(graphemes) };
}
