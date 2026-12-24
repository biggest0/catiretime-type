import { describe, expect, it } from 'vitest';

import {
	MISSED_SHOWN,
	percentText,
	topMissed,
	wholePercent,
} from '@/utils/typing/resultFigures';

describe('wholePercent', () => {
	it.each([
		[100, 100],
		[96.4, 96],
		// one wrong key in 300 is 99.67: never shown as a perfect 100
		[99.67, 99],
		[0, 0],
	])('writes %s as %s', (value, shown) => {
		expect(wholePercent(value)).toBe(shown);
	});

	it('keeps a whole figure whole: 29 of 100 as metrics.ts computes it', () => {
		// (29 ÷ 100) × 100 is 28.999999999999996 in floating point
		expect(wholePercent((29 / 100) * 100)).toBe(29);
	});
});

describe('percentText', () => {
	it('writes a percentage in the page’s language', () => {
		expect(percentText(96, 'en')).toBe('96%');
		expect(percentText(96, 'fr')).toBe(
			new Intl.NumberFormat('fr', { style: 'percent' }).format(0.96)
		);
	});
});

describe('topMissed', () => {
	it('lists the characters with the most wrong keys first', () => {
		expect(topMissed({ r: 2, é: 3, s: 1 })).toEqual([
			{ char: 'é', count: 3 },
			{ char: 'r', count: 2 },
			{ char: 's', count: 1 },
		]);
	});

	it(`keeps the first ${MISSED_SHOWN}, a tie in the order they were missed`, () => {
		const missed = { a: 1, b: 2, c: 1, d: 1, e: 1, f: 1, g: 1 };

		expect(topMissed(missed).map(({ char }) => char)).toEqual([
			'b',
			'a',
			'c',
			'd',
			'e',
		]);
	});

	it('gives nothing when nothing was missed', () => {
		expect(topMissed({})).toEqual([]);
	});
});
