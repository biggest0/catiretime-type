import { describe, expect, it } from 'vitest';

import { randomIndex, randomItem, seededRandom } from '@/utils/typing/random';

/**
 * A seed's first numbers.
 *
 * @param seed - The seed.
 * @param count - How many.
 * @returns They, in order.
 */
function draws(seed: number, count: number): number[] {
	const random = seededRandom(seed);
	return Array.from({ length: count }, () => random());
}

describe('seededRandom (plan 12.4b: mulberry32)', () => {
	it('gives the same numbers from the same seed, and others from another', () => {
		expect(draws(7, 20)).toEqual(draws(7, 20));
		expect(draws(8, 20)).not.toEqual(draws(7, 20));
	});

	it("keeps mulberry32's numbers, so a seed's test stays the same for good", () => {
		// bryc's reference code gives these; change them only knowing every
		// seed's random test changes too (a shared address's among them)
		expect(draws(7, 3)).toEqual([
			0.011704753153026104, 0.06195825757458806, 0.97690763277933,
		]);
	});

	it('gives numbers from 0 up to 1, spread evenly', () => {
		const numbers = draws(1, 10_000);
		const tenths = Array.from({ length: 10 }, () => 0);
		for (const number of numbers) tenths[Math.floor(number * 10)] += 1;

		expect(numbers.every((number) => number >= 0 && number < 1)).toBe(true);
		// each tenth about a tenth of them: 1,000, give or take 10%
		expect(tenths.every((count) => count > 900 && count < 1100)).toBe(true);
	});
});

describe('randomIndex and randomItem (plan 12.4b)', () => {
	it('gives every whole index under the length, and no other', () => {
		const random = seededRandom(3);
		const indices = new Set(
			Array.from({ length: 500 }, () => randomIndex(random, 7))
		);

		expect([...indices].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
	});

	it('gives every item, and no other', () => {
		const random = seededRandom(3);
		const items = new Set(
			Array.from({ length: 500 }, () => randomItem(random, ['a', 'b', 'c']))
		);

		expect([...items].sort()).toEqual(['a', 'b', 'c']);
	});
});
