/**
 * Decides whether a typed key matches the text (plan 8.3). Pure functions:
 * no DOM, no React, no clock.
 */

import type { MatchOptions } from '@/types/typingTypes';
import { BREAK } from '@/utils/typing/prepareText';

/**
 * In relaxed typography, the glyphs a plain key stands for (owner, plan
 * 8.3), each mapped to that key. Read both ways: a phone's "smart
 * punctuation" can send `’` where the text has `'`.
 */
const PLAIN_KEY: Readonly<Record<string, string>> = {
	// quotes, primes and single guillemets: ' (‘ ’ ‚ ‛ ′ ‹ ›)
	'\u2018': "'",
	'\u2019': "'",
	'\u201a': "'",
	'\u201b': "'",
	'\u2032': "'",
	'\u2039': "'",
	'\u203a': "'",
	// double quotes, the double prime and guillemets: " (“ ” „ ″ « »)
	'\u201c': '"',
	'\u201d': '"',
	'\u201e': '"',
	'\u2033': '"',
	'\u00ab': '"',
	'\u00bb': '"',
	// hyphens, dashes and the minus sign: - (‐ ‑ ‒ – — −)
	'\u2010': '-',
	'\u2011': '-',
	'\u2012': '-',
	'\u2013': '-',
	'\u2014': '-',
	'\u2212': '-',
	// the no-break space and the narrow no-break space: a space
	'\u00a0': ' ',
	'\u202f': ' ',
};

/**
 * The no-break spaces. A plain space types them in exact typography too
 * (owner, plan 8.3): on screen they look like a space, and few keyboards
 * type them.
 */
const NO_BREAK_SPACES: ReadonlySet<string> = new Set(['\u00a0', '\u202f']);

/**
 * The plain key typed for a glyph in relaxed typography.
 *
 * @param grapheme - One character of the text, or one typed.
 * @returns Its key in `PLAIN_KEY`, e.g. `'` for `’`; any other character
 *   itself.
 */
function plainKey(grapheme: string): string {
	return Object.hasOwn(PLAIN_KEY, grapheme) ? PLAIN_KEY[grapheme] : grapheme;
}

/**
 * Whether a typed key matches the text's next character. Letter case always
 * counts. In order:
 * - a break (`\n`) takes Enter, or with `lineBreaks: 'space'` a space too;
 *   nothing else does, and Enter never stands for a space;
 * - the exact character always counts (typed text is normalized like the
 *   text, NFC, so an "é" sent as "e" and an accent counts);
 * - a plain space counts for a no-break space, in both modes;
 * - in relaxed typography, a character with the same plain key counts, both
 *   ways (`'` for `’`, `’` for `'`, `“` for `«`).
 *
 * @param expected - The text's character (a grapheme from `prepareText`).
 * @param typed - The grapheme the key produced.
 * @param options - The visitor's `typography` and `lineBreaks` settings.
 * @returns Whether it counts as correct.
 */
export function matches(
	expected: string,
	typed: string,
	{ typography, lineBreaks }: MatchOptions
): boolean {
	const key = typed.normalize('NFC');

	if (expected === BREAK) {
		return key === BREAK || (lineBreaks === 'space' && key === ' ');
	}
	if (key === expected) return true;
	if (NO_BREAK_SPACES.has(expected) && key === ' ') return true;

	return typography === 'relaxed' && plainKey(key) === plainKey(expected);
}
