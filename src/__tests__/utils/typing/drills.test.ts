import { describe, expect, it } from 'vitest';

import { DRILL_LESSONS } from '@/constants/drillLessons';
import type { DrillKeys } from '@/types/drillTypes';
import type { RunOptions, RunState } from '@/types/typingTypes';
import {
	TIMED_AHEAD,
	TIMED_CHUNK,
	drillText,
	growTimedDrill,
	timedDrillText,
} from '@/utils/typing/drills';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

/** The seeds every rule is checked with, each lesson's test from each. */
const SEEDS = [1, 7, 42, 2026, 4294967295];

/** How many groups each test has: 1,000 a lesson, its five seeds'. */
const GROUPS = 200;

/** A random test of 30 seconds (plan 12.2a's limit), lenient. */
const TIMED: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
	timeLimitMs: 30_000,
};

/** The same run with no limit: a test of so many groups. */
const COUNTED: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
};

/**
 * A built-in lesson, by its number.
 *
 * @param id - Its number, 1 to 20.
 * @returns The lesson.
 */
const lesson = (id: number) => DRILL_LESSONS.find((each) => each.id === id)!;

/**
 * A new run of a test's text, as the page will make it: one line.
 *
 * @param text - The test.
 * @param options - Timed by default.
 * @returns The run, before anything is typed.
 */
function runOf(text: string, options = TIMED): RunState {
	return createRun(
		prepareText([{ text, breakAfter: 'end' }], options.typography),
		options
	);
}

/**
 * A run's text as typed.
 *
 * @param run - The run.
 * @returns Its characters, joined.
 */
const textOf = (run: RunState) => run.prepared.graphemes.join('');

/**
 * Types a run's text up to a position, all of it right, in one insert.
 *
 * @param run - The run.
 * @param to - The position to stop at.
 * @returns The run afterwards.
 */
function typeTo(run: RunState, to: number): RunState {
	const text = run.prepared.graphemes.slice(run.index, to).join('');
	return applyEvent(run, { type: 'insert', text, t: 1000 });
}

/**
 * How many characters of a run are still to type.
 *
 * @param run - The run.
 * @returns Its characters after the cursor.
 */
const ahead = (run: RunState) => run.prepared.graphemes.length - run.index;

/**
 * The share of groups that pass a check.
 *
 * @param groups - The groups.
 * @param check - What they pass.
 * @returns From 0 to 1.
 */
const share = (groups: string[], check: (group: string) => boolean) =>
	groups.filter(check).length / groups.length;

/** Each lesson's groups, from all five seeds. */
const lessonGroups = DRILL_LESSONS.map((each) => ({
	id: each.id,
	keys: each.keys,
	newKeys: each.newKeys,
	groups: SEEDS.flatMap((seed) => drillText(each, seed, GROUPS).split(' ')),
}));

/** Every group of every lesson, with its lesson, for the rules. */
const groups = lessonGroups.flatMap(({ id, keys, newKeys, groups }) =>
	groups.map((group) => ({ id, keys, newKeys, group }))
);

/** A lesson's groups, from all five seeds. */
const groupsOf = (id: number) =>
	lessonGroups.find((each) => each.id === id)!.groups;

/**
 * A group's keys besides its marks: its letters, capitals and digits.
 *
 * @param group - The group.
 * @returns Those keys, in order.
 */
const bodyOf = (group: string) => group.replace(/[^A-Za-z0-9]/g, '');

// Where writing puts each kind of key (owner, 12.4b: 3a; 12.4d: 3a): a
// capital first, a number its digits alone, then one mark at most:
// , . ; : ? ! after, - ' / between two keys (a number never takes ', 4a),
// ( ) and " " around.
const WORD = '(?:[A-Z]?[a-z]+|[0-9]+)';
const BETWEEN_LETTERS = "[A-Za-z][a-z]*['/-][a-z]+";
const BETWEEN_DIGITS = '[0-9]+[/-][0-9]+';
const SHAPE = new RegExp(
	`^(?:${WORD}|${WORD}[,.;:?!]|\\(${WORD}\\)|"${WORD}"|${BETWEEN_LETTERS}|${BETWEEN_DIGITS})$`
);

describe('drillText (plan 12.4b, D23)', () => {
	it('makes the same test from the same seed, and another from another', () => {
		expect(drillText(lesson(3), 7, 30)).toBe(drillText(lesson(3), 7, 30));
		expect(drillText(lesson(3), 8, 30)).not.toBe(drillText(lesson(3), 7, 30));
	});

	it("keeps the same test for a seed, so a shared address's stays (this version's)", () => {
		// taken from the first build: change it only knowing every seed's
		// test changes too
		expect(drillText(lesson(3), 7, 12)).toBe(
			'le ekh djed hesds iekg eadi eg gle eif; ie slki ieik'
		);
	});

	it('gives as many groups as asked, on one line, one space between', () => {
		for (const each of DRILL_LESSONS) {
			const text = drillText(each, 7, GROUPS);

			expect({ id: each.id, count: text.split(' ').length }).toEqual({
				id: each.id,
				count: GROUPS,
			});
			expect(text).not.toMatch(/\s{2}|^\s|\s$|\n/);
		}
		expect(drillText(lesson(3), 7, 0)).toBe('');
	});

	it("types only its lesson's keys", () => {
		const strays = groups.filter(
			({ keys, group }) => ![...group].every((key) => keys.includes(key))
		);

		expect(strays).toEqual([]);
	});

	it('holds one of its new keys in every group (owner, 12.4b: 2a)', () => {
		const without = groups.filter(
			({ newKeys, group }) => ![...group].some((key) => newKeys.includes(key))
		);

		expect(without).toEqual([]);
	});

	it('never types the same key twice in a row, a capital and its letter included (5a)', () => {
		const doubled = groups.filter(({ group }) => /(.)\1/iu.test(group));

		expect(doubled).toEqual([]);
	});

	it('makes groups of 2 to 5 keys besides their mark, most of them 3 or 4 (1a)', () => {
		const lengths = groups.map(({ group }) => bodyOf(group).length);
		const middle = lengths.filter((length) => length === 3 || length === 4);

		expect(lengths.every((length) => length >= 2 && length <= 5)).toBe(true);
		// 6 of the 8 lengths drawn from: 75%
		expect(middle.length / lengths.length).toBeGreaterThan(0.7);
		expect(middle.length / lengths.length).toBeLessThan(0.8);
	});

	it('puts capitals and marks where writing does, a number its digits alone (3a)', () => {
		const misplaced = groups.filter(({ group }) => !SHAPE.test(group));

		expect(misplaced).toEqual([]);
	});

	it('brings in earlier marks and capitals about one group in five (4a)', () => {
		// lesson 3's one earlier mark is the home row's ;
		const semicolons = share(groupsOf(3), (group) => group.includes(';'));
		// lesson 13's are ; , . / (lessons 1, 10, 11, 12)
		const marks = share(groupsOf(13), (group) => /[;,./]/.test(group));
		// lesson 18's capitals are 15's and 16's
		const capitals = share(groupsOf(18), (group) => /^["(]?[A-Z]/.test(group));

		for (const found of [semicolons, marks, capitals]) {
			expect(found).toBeGreaterThan(0.15);
			expect(found).toBeLessThan(0.25);
		}
	});

	it('uses every new key, and every letter of a lesson with letters', () => {
		for (const { id, keys, newKeys, groups } of lessonGroups) {
			const typed = new Set(groups.join(''));
			const letters = [...keys].filter((key) => /[a-z]/.test(key));
			const missing = [...newKeys, ...letters].filter((key) => !typed.has(key));

			expect({ id, missing }).toEqual({ id, missing: [] });
		}
	});

	it('puts a pair around a group only when the lesson has both marks', () => {
		const closing: DrillKeys = { keys: 'asdfjkl)', newKeys: ')' };
		const text = drillText(closing, 7, 50);

		expect(text.split(' ').every((group) => group.endsWith(')'))).toBe(true);
		expect(text).not.toContain('(');
	});

	it('puts [ ] and { } around a group, + = * / between two keys (owner, 12.4d: 1a, 2a, 3a)', () => {
		const brackets: DrillKeys = { keys: 'asdfjkl[]{}', newKeys: '[]{}' };
		const symbols: DrillKeys = { keys: 'asdfjkl+=*/', newKeys: '+=*/' };
		const around = drillText(brackets, 7, 100).split(' ');
		const between = drillText(symbols, 7, 100).split(' ');

		expect(
			around.filter((group) => !/^(?:\[[a-z]+\]|\{[a-z]+\})$/.test(group))
		).toEqual([]);
		expect(
			between.filter((group) => !/^[a-z]+[+=*/][a-z]+$/.test(group))
		).toEqual([]);
	});

	it('makes about one group in five a number where the new keys are marks (owner, 12.4d: 4a)', () => {
		// lesson 19's new keys are ? ! : ( ); its digits, lesson 17's
		const numbers = share(groupsOf(19), (group) => /[0-9]/.test(group));
		// a new letter can't be in a number: none, digits or not
		const letters: DrillKeys = { keys: 'asdfjkl123', newKeys: 'jk' };

		expect(numbers).toBeGreaterThan(0.15);
		expect(numbers).toBeLessThan(0.25);
		expect(drillText(letters, 7, 200)).not.toMatch(/[0-9]/);
		expect(share(groupsOf(13), (group) => /[0-9]/.test(group))).toBe(0);
	});

	it("never puts an apostrophe in a number (4a: 754'63 reads wrong)", () => {
		const withApostrophe = groups.filter(
			({ group }) => /[0-9]/.test(group) && group.includes("'")
		);

		// a lesson of new digits with an earlier ' (none of the twenty)
		const digits: DrillKeys = {
			keys: "asdfjkl'0123456789",
			newKeys: '0123456789',
		};

		expect(withApostrophe).toEqual([]);
		expect(drillText(digits, 7, 300)).not.toMatch(/[0-9]'|'[0-9]/);
		// lesson 18 still makes numbers, with its " and - only
		expect(groupsOf(18).some((group) => /[0-9]/.test(group))).toBe(true);
	});

	it('still ends on a lesson too small to avoid a double', () => {
		const one: DrillKeys = { keys: 'a', newKeys: 'a' };
		const two: DrillKeys = { keys: 'ab', newKeys: 'b' };
		const pairs = drillText(two, 7, 50).split(' ');

		expect(drillText(one, 7, 4)).toBe('a a a a');
		expect(pairs.every((group) => group.includes('b'))).toBe(true);
		expect(pairs.filter((group) => /(.)\1/.test(group))).toEqual([]);
	});

	it('gives no test for a lesson with no letter or digit', () => {
		const marks: DrillKeys = { keys: ',.;/', newKeys: ',' };
		const none: DrillKeys = { keys: '', newKeys: '' };

		expect(drillText(marks, 7, 5)).toBe('');
		expect(drillText(none, 7, 5)).toBe('');
		expect(timedDrillText(none, 7)).toBe('');
	});
});

describe("a timed test (plan 12.4b: 6a, with 12.2b's extendRun)", () => {
	it("starts with TIMED_CHUNK characters, the first groups of the same seed's test", () => {
		const text = timedDrillText(lesson(3), 7);
		const count = text.split(' ').length;

		expect(text.length).toBeGreaterThanOrEqual(TIMED_CHUNK);
		expect(text).toBe(drillText(lesson(3), 7, count));
		// no group more than it needs
		expect(drillText(lesson(3), 7, count - 1).length).toBeLessThan(TIMED_CHUNK);
	});

	it("grows by the same test's next groups once fewer than TIMED_AHEAD characters are left, as often as needed", () => {
		const start = runOf(drillText(lesson(20), 7, 5));
		const once = growTimedDrill(typeTo(start, 3), lesson(20), 7);
		const typed = typeTo(
			once,
			once.prepared.graphemes.length - TIMED_AHEAD + 1
		);
		const twice = growTimedDrill(typed, lesson(20), 7);

		for (const [before, after] of [
			[start, once],
			[typed, twice],
		]) {
			// the seed's own test, longer; the run itself unchanged
			expect(textOf(after)).toBe(
				drillText(lesson(20), 7, after.prepared.words.length)
			);
			expect(ahead(after)).toBeGreaterThanOrEqual(TIMED_AHEAD);
			expect(after.prepared.words.length).toBeGreaterThan(
				before.prepared.words.length
			);
		}
		expect(twice.index).toBe(typed.index);
		expect(twice.keystrokes).toBe(typed.keystrokes);
	});

	it('leaves a test with enough left as it is (the same run)', () => {
		const run = typeTo(runOf(timedDrillText(lesson(3), 7)), 20);

		expect(growTimedDrill(run, lesson(3), 7)).toBe(run);
	});

	it('never grows a test of so many groups, or a finished one', () => {
		const counted = runOf(drillText(lesson(3), 7, 5), COUNTED);
		const started = typeTo(runOf(drillText(lesson(3), 7, 5)), 1);
		const finished = applyEvent(started, { type: 'timeUp', t: 31_000 });

		expect(finished.status).toBe('finished');
		expect(growTimedDrill(counted, lesson(3), 7)).toBe(counted);
		expect(growTimedDrill(finished, lesson(3), 7)).toBe(finished);
	});
});
