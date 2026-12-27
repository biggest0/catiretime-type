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
 * The plain key typed for a glyph in relaxed typography. A Practice
 * search reads texts through it too (`textSearch.ts`, plan 11g-3b), so
 * what the typing takes as the same, the search does.
 *
 * @param grapheme - One character of the text, or one typed.
 * @returns Its key in `PLAIN_KEY`, e.g. `'` for `’`; any other character
 *   itself.
 */
export function plainKey(grapheme: string): string {
	return Object.hasOwn(PLAIN_KEY, grapheme) ? PLAIN_KEY[grapheme] : grapheme;
}

/**
 * The accents of Latin letters (Unicode's combining diacritical marks,
 * U+0300 to U+036F): what relaxed typography forgives (owner, 8.7b). Only
 * these: removing every combining mark (`\p{M}`) would also turn a keycap
 * emoji into its digit and a Hindi syllable into its consonant (measured).
 */
const LATIN_ACCENTS = /[\u0300-\u036f]/g;

/**
 * A character without its Latin accents.
 *
 * @param grapheme - One character, NFC.
 * @returns It without them, NFC: `é` → `e`, `Ç` → `C`; anything else
 *   unchanged (`œ`, `ø` and `ß` are letters of their own).
 */
function withoutAccents(grapheme: string): string {
	return grapheme.normalize('NFD').replace(LATIN_ACCENTS, '').normalize('NFC');
}

/**
 * Whether one character is the other with its accents left off, either way
 * (owner, 8.7b): `e` for `é`, `é` for `e`. Another accent isn't (`è` for
 * `é`): in French it's another word (`pécher`, `pêcher`).
 *
 * @param expected - The text's character.
 * @param key - The typed one, NFC.
 * @returns `true` when they're the same letter and one has no accent.
 */
function isAccentLeftOff(expected: string, key: string): boolean {
	const bareExpected = withoutAccents(expected);
	const bareKey = withoutAccents(key);
	return (
		bareExpected === bareKey && (bareExpected === expected || bareKey === key)
	);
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
 *   ways (`'` for `’`, `’` for `'`, `“` for `«`);
 * - in relaxed typography, a letter with its accents left off counts, both
 *   ways (`e` for `é`, `é` for `e`), but not another accent (`è` for `é`).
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

	if (typography === 'exact') return false;
	return plainKey(key) === plainKey(expected) || isAccentLeftOff(expected, key);
}
