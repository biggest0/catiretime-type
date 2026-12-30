import { describe, expect, it } from 'vitest';

import { DRILL_LESSONS } from '@/constants/drillLessons';
import { LANGUAGES } from '@/i18n/languages';
import { cleanSegmentText } from '@/utils/typing/prepareText';

/** The numbers lesson: its digits alone (owner, 12.4a: 5c). */
const NUMBERS_LESSON = 17;

/**
 * A string's characters as a set, for comparing keys in any order.
 *
 * @param keys - The keys, e.g. `'asdf'`.
 * @returns Its characters, each once.
 */
const set = (keys: string) => new Set([...keys]);

/**
 * Whether two key lists hold the same keys, in any order.
 *
 * @param a - One list.
 * @param b - The other.
 * @returns `true` for the same keys.
 */
const sameKeys = (a: string, b: string) =>
	set(a).size === set(b).size && [...set(a)].every((key) => b.includes(key));

/** Every group of letters in every lesson, with its lesson, for the rules. */
const groups = DRILL_LESSONS.flatMap(({ id, keys, newKeys, paragraphs }) =>
	paragraphs.flatMap((paragraph) =>
		paragraph.split(' ').map((group) => ({ id, keys, newKeys, group }))
	)
);

describe('DRILL_LESSONS (plan 12.4a, D23)', () => {
	it('has twenty lessons, numbered 1 to 20', () => {
		expect(DRILL_LESSONS.map(({ id }) => id)).toEqual(
			Array.from({ length: 20 }, (_, index) => index + 1)
		);
	});

	it('gives every lesson three paragraphs, already clean, one space between groups', () => {
		for (const { id, paragraphs } of DRILL_LESSONS) {
			expect({ id, count: paragraphs.length }).toEqual({ id, count: 3 });
			for (const paragraph of paragraphs) {
				expect(cleanSegmentText(paragraph)).toBe(paragraph);
				expect(paragraph).not.toMatch(/ {2}|^ | $/);
			}
		}
	});

	it("types only each lesson's keys", () => {
		const strays = groups.filter(
			({ keys, group }) => ![...group].every((key) => keys.includes(key))
		);

		expect(strays).toEqual([]);
	});

	it('holds one of its new keys at least in every group', () => {
		const without = groups.filter(
			({ newKeys, group }) => ![...group].some((key) => newKeys.includes(key))
		);

		expect(without).toEqual([]);
	});

	it('has 8 keys at least in every lesson (owner, 12.4a: 6a), each once, no space', () => {
		for (const { id, keys, newKeys } of DRILL_LESSONS) {
			expect({ id, enough: set(keys).size >= 8 }).toEqual({ id, enough: true });
			expect({ id, once: set(keys).size === [...keys].length }).toEqual({
				id,
				once: true,
			});
			expect(keys).not.toContain(' ');
			expect({
				id,
				among: [...newKeys].every((key) => keys.includes(key)),
			}).toEqual({
				id,
				among: true,
			});
		}
	});

	it('builds each lesson on the keys before it: its keys are those and its new ones', () => {
		// a review's keys are all new, and it brings none not learned before;
		// the numbers lesson has its digits alone (5c), learned all the same
		let learned = '';
		for (const { id, keys, newKeys } of DRILL_LESSONS) {
			const expected =
				id === NUMBERS_LESSON ? newKeys : [...set(learned + newKeys)].join('');
			expect({ id, keys: sameKeys(keys, expected) }).toEqual({
				id,
				keys: true,
			});
			// a review (every key new, after the first lesson) teaches none
			const review =
				id !== 1 && id !== NUMBERS_LESSON && sameKeys(keys, newKeys);
			if (review) {
				expect({
					id,
					taught: [...keys].every((key) => learned.includes(key)),
				}).toEqual({ id, taught: true });
			}
			learned += newKeys;
		}
	});

	it('keeps the numbers lesson to its digits (owner, 12.4a: 5c)', () => {
		const numbers = DRILL_LESSONS.find(({ id }) => id === NUMBERS_LESSON)!;

		expect(sameKeys(numbers.keys, '0123456789')).toBe(true);
		expect(sameKeys(numbers.newKeys, '0123456789')).toBe(true);
	});

	it('makes each lesson about a minute and a half for a beginner (80 to 200 characters)', () => {
		for (const { id, paragraphs } of DRILL_LESSONS) {
			const characters = paragraphs.join('\n').length;

			expect({ id, fits: characters >= 80 && characters <= 200 }).toEqual({
				id,
				fits: true,
			});
		}
	});

	it.each(LANGUAGES.map(({ code }) => code))(
		'titles every lesson in %s, each title its own',
		(code) => {
			const titles = DRILL_LESSONS.map(({ title }) => title[code]);

			expect(titles.every((title) => title.trim().length > 0)).toBe(true);
			expect(new Set(titles).size).toBe(DRILL_LESSONS.length);
		}
	);
});
