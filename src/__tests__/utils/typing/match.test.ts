import { describe, expect, it } from 'vitest';

import type { MatchOptions } from '@/types/typingTypes';
import { matches } from '@/utils/typing/match';
import { BREAK } from '@/utils/typing/prepareText';

const RELAXED: MatchOptions = { typography: 'relaxed', lineBreaks: 'enter' };
const EXACT: MatchOptions = { typography: 'exact', lineBreaks: 'enter' };

/** The no-break spaces, which a plain space types in both modes. */
const NO_BREAK_SPACES = [
	['a no-break space', '\u00a0'],
	['a narrow no-break space', '\u202f'],
] as const;

/**
 * Each glyph a plain key stands for in relaxed typography: its name, the
 * glyph and the key (owner, plan 8.3).
 */
const EQUIVALENTS = [
	['a left single quote', '\u2018', "'"],
	['a right single quote (apostrophe)', '\u2019', "'"],
	['a low single quote', '\u201a', "'"],
	['a reversed single quote', '\u201b', "'"],
	['a prime', '\u2032', "'"],
	['a single left guillemet', '\u2039', "'"],
	['a single right guillemet', '\u203a', "'"],
	['a left double quote', '\u201c', '"'],
	['a right double quote', '\u201d', '"'],
	['a low double quote', '\u201e', '"'],
	['a double prime', '\u2033', '"'],
	['a left guillemet', '\u00ab', '"'],
	['a right guillemet', '\u00bb', '"'],
	['a hyphen', '\u2010', '-'],
	['a non-breaking hyphen', '\u2011', '-'],
	['a figure dash', '\u2012', '-'],
	['an en dash', '\u2013', '-'],
	['an em dash', '\u2014', '-'],
	['a minus sign', '\u2212', '-'],
	...NO_BREAK_SPACES.map(([name, glyph]) => [name, glyph, ' '] as const),
] as const;

/**
 * The accented letters of French, each with its plain letter: what relaxed
 * typography forgives, both ways (owner, 8.7b).
 */
const FRENCH_ACCENTED = [
	['\u00e0', 'a'],
	['\u00e2', 'a'],
	['\u00e4', 'a'],
	['\u00e7', 'c'],
	['\u00e9', 'e'],
	['\u00e8', 'e'],
	['\u00ea', 'e'],
	['\u00eb', 'e'],
	['\u00ee', 'i'],
	['\u00ef', 'i'],
	['\u00f4', 'o'],
	['\u00f6', 'o'],
	['\u00f9', 'u'],
	['\u00fb', 'u'],
	['\u00fc', 'u'],
	['\u00ff', 'y'],
	['\u00c0', 'A'],
	['\u00c2', 'A'],
	['\u00c4', 'A'],
	['\u00c7', 'C'],
	['\u00c9', 'E'],
	['\u00c8', 'E'],
	['\u00ca', 'E'],
	['\u00cb', 'E'],
	['\u00ce', 'I'],
	['\u00cf', 'I'],
	['\u00d4', 'O'],
	['\u00d6', 'O'],
	['\u00d9', 'U'],
	['\u00db', 'U'],
	['\u00dc', 'U'],
	['\u0178', 'Y'],
] as const;

describe('matches', () => {
	it.each([RELAXED, EXACT])(
		'counts the same character ($typography)',
		(options) => {
			expect(matches('a', 'a', options)).toBe(true);
			expect(matches('\u00e9', '\u00e9', options)).toBe(true);
		}
	);

	it.each([RELAXED, EXACT])(
		'counts an "é" typed as "e" and an accent ($typography)',
		(options) => {
			expect(matches('\u00e9', 'e\u0301', options)).toBe(true);
		}
	);

	it.each([RELAXED, EXACT])('counts letter case ($typography)', (options) => {
		expect(matches('a', 'A', options)).toBe(false);
		// an accent left off doesn't change that (owner, 8.7b)
		expect(matches('\u00c9', 'e', options)).toBe(false);
		expect(matches('\u00e9', 'E', options)).toBe(false);
		expect(matches('\u00c9', '\u00e9', options)).toBe(false);
	});

	it.each(EQUIVALENTS)(
		'relaxed: counts the plain key for %s',
		(_name, glyph, key) => {
			expect(matches(glyph, key, RELAXED)).toBe(true);
		}
	);

	// a phone's "smart punctuation" can send the glyph for the plain key
	it.each(EQUIVALENTS)(
		'relaxed: counts %s typed where the text has the plain key',
		(_name, glyph, key) => {
			expect(matches(key, glyph, RELAXED)).toBe(true);
		}
	);

	it.each(EQUIVALENTS)('counts %s itself, in both modes', (_name, glyph) => {
		expect(matches(glyph, glyph, RELAXED)).toBe(true);
		expect(matches(glyph, glyph, EXACT)).toBe(true);
	});

	it.each(EQUIVALENTS.filter(([, , key]) => key !== ' '))(
		'exact: refuses the plain key for %s',
		(_name, glyph, key) => {
			expect(matches(glyph, key, EXACT)).toBe(false);
		}
	);

	// on screen the two look the same, and few keyboards type the first
	it.each(NO_BREAK_SPACES)(
		'exact: counts a plain space for %s (owner, plan 8.3)',
		(_name, noBreak) => {
			expect(matches(noBreak, ' ', EXACT)).toBe(true);
		}
	);

	it('relaxed: counts another glyph of the same key', () => {
		// « typed as the closing double quote: both are "
		expect(matches('\u00ab', '\u201d', RELAXED)).toBe(true);
	});

	it.each([RELAXED, EXACT])(
		'never counts one key for another ($typography)',
		(options) => {
			expect(matches("'", '"', options)).toBe(false);
			expect(matches('-', "'", options)).toBe(false);
			expect(matches('\u2014', '"', options)).toBe(false);
		}
	);

	describe('accents (owner, 8.7b)', () => {
		it.each(FRENCH_ACCENTED)(
			'relaxed: counts the plain letter for %s',
			(accented, plain) => {
				expect(matches(accented, plain, RELAXED)).toBe(true);
			}
		);

		it.each(FRENCH_ACCENTED)(
			'relaxed: counts %s typed where the text has the plain letter',
			(accented, plain) => {
				expect(matches(plain, accented, RELAXED)).toBe(true);
			}
		);

		it.each(FRENCH_ACCENTED)(
			'exact: refuses %s and %s for each other',
			(accented, plain) => {
				expect(matches(accented, plain, EXACT)).toBe(false);
				expect(matches(plain, accented, EXACT)).toBe(false);
			}
		);

		it("relaxed: counts the plain letter for other languages' accents", () => {
			// Spanish n with a tilde, Czech r with a caron, Vietnamese e with two
			expect(matches('\u00f1', 'n', RELAXED)).toBe(true);
			expect(matches('\u0159', 'r', RELAXED)).toBe(true);
			expect(matches('\u1ec7', 'e', RELAXED)).toBe(true);
		});

		// another accent is another word: pécher (to sin), pêcher (to fish)
		it('relaxed: refuses another accent on the same letter', () => {
			expect(matches('\u00e9', '\u00ea', RELAXED)).toBe(false);
			expect(matches('\u00e9', '\u00e8', RELAXED)).toBe(false);
			expect(matches('\u00ef', '\u00ee', RELAXED)).toBe(false);
		});

		it('relaxed: leaves letters of their own alone (o with a stroke, sharp s)', () => {
			expect(matches('\u00f8', 'o', RELAXED)).toBe(false);
			expect(matches('\u00df', 's', RELAXED)).toBe(false);
		});

		// only Latin accents: other marks are part of the character
		it('relaxed: keeps the marks that are not Latin accents', () => {
			// the keycap emoji "1" isn't a 1
			expect(matches('1\ufe0f\u20e3', '1', RELAXED)).toBe(false);
			expect(matches('1', '1\ufe0f\u20e3', RELAXED)).toBe(false);
			// a Hindi syllable isn't its consonant alone
			expect(matches('\u0915\u093f', '\u0915', RELAXED)).toBe(false);
		});
	});

	describe('a break', () => {
		it.each(['enter', 'space'] as const)(
			'counts Enter (lineBreaks: %s)',
			(lineBreaks) => {
				expect(matches(BREAK, BREAK, { ...RELAXED, lineBreaks })).toBe(true);
				expect(matches(BREAK, BREAK, { ...EXACT, lineBreaks })).toBe(true);
			}
		);

		it("counts a space only with lineBreaks: 'space'", () => {
			expect(matches(BREAK, ' ', { ...RELAXED, lineBreaks: 'enter' })).toBe(
				false
			);
			expect(matches(BREAK, ' ', { ...RELAXED, lineBreaks: 'space' })).toBe(
				true
			);
			expect(matches(BREAK, ' ', { ...EXACT, lineBreaks: 'space' })).toBe(true);
		});

		it('counts no other key', () => {
			expect(matches(BREAK, 'a', { ...RELAXED, lineBreaks: 'space' })).toBe(
				false
			);
		});
	});

	it.each(['enter', 'space'] as const)(
		'never counts Enter for a space (lineBreaks: %s)',
		(lineBreaks) => {
			expect(matches(' ', BREAK, { ...RELAXED, lineBreaks })).toBe(false);
			expect(matches('\u00a0', BREAK, { ...RELAXED, lineBreaks })).toBe(false);
		}
	);
});
