/**
 * Turns a text from the backend into what the visitor types (plan 8.2). Pure
 * functions: no DOM, no React, no clock.
 */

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
