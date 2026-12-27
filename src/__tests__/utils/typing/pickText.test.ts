import { describe, expect, it } from 'vitest';

import { addSeen, pickUnseen } from '@/utils/typing/pickText';

const IDS = [1, 2, 3, 4];

/**
 * A stand-in for `Math.random` that always gives the same number.
 *
 * @param value - The number, from 0 up to (not including) 1.
 * @returns The function.
 */
const always = (value: number) => () => value;

describe('pickUnseen', () => {
	it('picks among the texts not seen yet, by the random number', () => {
		// 1 and 3 seen: 2 and 4 left, the first half of the range gives 2
		expect(pickUnseen(IDS, [1, 3], always(0))).toBe(2);
		expect(pickUnseen(IDS, [1, 3], always(0.49))).toBe(2);
		expect(pickUnseen(IDS, [1, 3], always(0.5))).toBe(4);
		expect(pickUnseen(IDS, [1, 3], always(0.99))).toBe(4);
	});

	it('picks among them all with nothing seen', () => {
		expect(pickUnseen(IDS, [], always(0))).toBe(1);
		expect(pickUnseen(IDS, [], always(0.99))).toBe(4);
	});

	it('never gives a seen text while one is left', () => {
		for (let step = 0; step < 100; step++) {
			expect(pickUnseen(IDS, [4, 1, 2], always(step / 100))).toBe(3);
		}
	});

	it('picks any but the last shown once every one is seen', () => {
		const picks = new Set(
			Array.from({ length: 100 }, (_, step) =>
				pickUnseen(IDS, [1, 2, 3, 4], always(step / 100))
			)
		);

		expect([...picks].sort()).toEqual([1, 2, 3]);
	});

	it('ignores a seen id that is no text', () => {
		expect(pickUnseen(IDS, [99, 1, 2, 3], always(0))).toBe(4);
	});

	it('picks Math.random by default', () => {
		expect(IDS).toContain(pickUnseen(IDS, []));
	});
});

describe('addSeen', () => {
	it('adds a shown text after the others, oldest first', () => {
		expect(addSeen([1, 3], 2, IDS.length)).toEqual([1, 3, 2]);
	});

	it('keeps a text seen again where it was (a reload)', () => {
		expect(addSeen([1, 3], 1, IDS.length)).toEqual([1, 3]);
	});

	it('starts the round again with the last one once all are seen', () => {
		expect(addSeen([1, 2, 3], 4, IDS.length)).toEqual([4]);
	});

	it('changes nothing it was given', () => {
		const seen = [1, 3];
		addSeen(seen, 2, IDS.length);

		expect(seen).toEqual([1, 3]);
	});
});
