import { describe, expect, it } from 'vitest';

import type { PassageInfo } from '@/types/passageTypes';
import {
	nextInWork,
	WORK_PAGE_SIZE,
	workPageAfter,
} from '@/utils/typing/passageOrder';

/**
 * A passage as a work's list gives it: an original line by a made-up
 * author (plan §5.4), at its place in the work.
 *
 * @param id - Its id.
 * @param position - Its place in the work, from 1.
 * @returns The passage.
 */
const info = (id: string, position: number): PassageInfo => ({
	id,
	workId: 'w1',
	workTitle: 'Notes from the Third Floor',
	author: 'Mara Quill',
	form: 'prose',
	lang: 'en',
	position,
	excerpt: 'The cat on the third floor keeps its own hours.',
	lengthBand: 'short',
});

describe('workPageAfter (plan 12.5c)', () => {
	it("is the backend's most a page", () => {
		expect(WORK_PAGE_SIZE).toBe(50);
	});

	it.each([
		[1, 1],
		[49, 1],
		[50, 2],
		[99, 2],
		[100, 3],
	])(
		'after position %i, the next is on page %i (positions 1, 2, 3…)',
		(position, page) => {
			expect(workPageAfter(position)).toBe(page);
		}
	);
});

describe('nextInWork (plan 12.5c)', () => {
	const work = [info('a', 1), info('b', 2), info('c', 3)];

	it("gives the passage after the one typed, in the work's order", () => {
		expect(nextInWork(work, 1)).toBe('b');
		expect(nextInWork(work, 2)).toBe('c');
	});

	it("gives none after the work's last, or in a page past its end", () => {
		expect(nextInWork(work, 3)).toBeNull();
		expect(nextInWork([], 3)).toBeNull();
	});

	it('skips a gap in the positions, never going back', () => {
		expect(nextInWork([info('a', 1), info('d', 4)], 1)).toBe('d');
		expect(nextInWork([info('a', 1), info('d', 4)], 2)).toBe('d');
	});
});
