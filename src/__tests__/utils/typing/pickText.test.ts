import { describe, expect, it } from 'vitest';

import {
	addSeen,
	addSeenArticles,
	MAX_EXCLUDED,
	nextExcludeLevel,
	pickUnseen,
	randomExclude,
} from '@/utils/typing/pickText';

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

describe('randomExclude (plan 11g-2)', () => {
	const SEEN = ['s1', 's2', 's3'];

	it('leaves out the run’s own articles, then every one seen, the latest first', () => {
		expect(randomExclude(['a'], SEEN, 0)).toEqual(['a', 's3', 's2', 's1']);
	});

	it('leaves out only the last one seen at the next level: a new round', () => {
		expect(randomExclude(['a'], SEEN, 1)).toEqual(['a', 's3']);
	});

	it('leaves out only the run’s own at the last level', () => {
		expect(randomExclude(['a'], SEEN, 2)).toEqual(['a']);
	});

	it('names an article once, even when the run’s is seen too', () => {
		expect(randomExclude(['s3'], SEEN, 0)).toEqual(['s3', 's2', 's1']);
	});

	it(`sends no more than the backend reads (${MAX_EXCLUDED}), the run’s and the latest kept`, () => {
		const seen = Array.from({ length: 150 }, (_, index) => `s${index}`);

		const exclude = randomExclude(['a'], seen, 0);

		expect(exclude).toHaveLength(MAX_EXCLUDED);
		expect(exclude.slice(0, 3)).toEqual(['a', 's149', 's148']);
	});

	it('changes nothing it was given', () => {
		const seen = [...SEEN];
		randomExclude(['a'], seen, 0);

		expect(seen).toEqual(SEEN);
	});
});

describe('nextExcludeLevel (plan 11g-2)', () => {
	it('goes to a new round once every article seen is used up', () => {
		expect(nextExcludeLevel(['a'], ['s1', 's2'], 0)).toBe(1);
	});

	it('goes to the last level once a new round is used up', () => {
		expect(nextExcludeLevel(['a'], ['s1', 's2'], 1)).toBe(2);
	});

	it('skips a level that would leave out as many', () => {
		// one seen: a new round leaves it out still, so straight to the last
		expect(nextExcludeLevel(['a'], ['s1'], 0)).toBe(2);
		// the run's own is the one seen: nothing more to drop
		expect(nextExcludeLevel(['a'], ['a'], 0)).toBeNull();
	});

	it('has none after the last level: no other article at all', () => {
		expect(nextExcludeLevel(['a'], ['s1', 's2'], 2)).toBeNull();
		expect(nextExcludeLevel([], [], 0)).toBeNull();
	});
});

describe('addSeenArticles (plan 11g-2)', () => {
	it('adds a run’s articles after the others, oldest first', () => {
		expect(addSeenArticles(['s1', 's2'], ['a', 'b'])).toEqual([
			's1',
			's2',
			'a',
			'b',
		]);
	});

	it('moves one seen before to the end: the latest', () => {
		expect(addSeenArticles(['s1', 'a', 's2'], ['a'])).toEqual([
			's1',
			's2',
			'a',
		]);
	});

	it(`keeps the latest ${MAX_EXCLUDED}, as many as a request can leave out`, () => {
		const seen = Array.from(
			{ length: MAX_EXCLUDED },
			(_, index) => `s${index}`
		);

		const next = addSeenArticles(seen, ['a']);

		expect(next).toHaveLength(MAX_EXCLUDED);
		expect(next[0]).toBe('s1');
		expect(next[next.length - 1]).toBe('a');
	});

	it('changes nothing it was given', () => {
		const seen = ['s1'];
		addSeenArticles(seen, ['a']);

		expect(seen).toEqual(['s1']);
	});
});
