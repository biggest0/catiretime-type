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
