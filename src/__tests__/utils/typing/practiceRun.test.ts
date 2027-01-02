import { describe, expect, it } from 'vitest';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import type { RunOptions, RunState } from '@/types/typingTypes';
import { TIMED_AHEAD, TIMED_CHUNK } from '@/utils/typing/drills';
import { applyEvent, createRun } from '@/utils/typing/engine';
import {
	growTimedPractice,
	practiceLine,
	practiceTextsFrom,
	practiceWordsText,
	timedPracticeText,
} from '@/utils/typing/practiceRun';
import { prepareText } from '@/utils/typing/prepareText';
import { textLength } from '@/utils/typing/textLength';

/** A Practice test with no time limit, lenient. */
const UNTIMED: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'space',
};

/** A timed Practice test of 30 seconds. */
const TIMED: RunOptions = { ...UNTIMED, timeLimitMs: 30_000 };

/**
 * A text as the page prepares it: one line.
 *
 * @param text - The text.
 * @returns It prepared, relaxed.
 */
const prepared = (text: string) =>
	prepareText([{ text, breakAfter: 'end' }], 'relaxed');

/**
 * The words in a text, as the line under it counts them (`textLength`).
 *
 * @param text - The text.
 * @returns Its words.
 */
const wordsIn = (text: string) => textLength(prepared(text)).words;

/**
 * A Practice text by its number.
 *
 * @param id - Its number.
 * @returns The text.
 */
const text = (id: number) => PRACTICE_TEXTS.find((each) => each.id === id)!;

/**
 * Types a run's text up to a position, all of it right, in one insert.
 *
 * @param run - The run.
 * @param to - The position to stop at.
 * @returns The run afterwards.
 */
function typeTo(run: RunState, to: number): RunState {
	const typed = run.prepared.graphemes.slice(run.index, to).join('');
	return applyEvent(run, { type: 'insert', text: typed, t: 1 });
}

describe('practiceTextsFrom (12.13e: the next numbers)', () => {
	it('gives the texts from one on, in order, the first after the last', () => {
		const ids = practiceTextsFrom(19).map(({ id }) => id);

		expect(ids.slice(0, 4)).toEqual([19, 20, 1, 2]);
		expect(ids).toHaveLength(PRACTICE_TEXTS.length);
	});

	it('gives none for a number that is no text', () => {
		expect(practiceTextsFrom(999)).toEqual([]);
	});
});

describe('practiceLine (owner, 12.13e: "One line, as Drills")', () => {
	it("gives a text's paragraphs a space apart, in the language asked", () => {
		expect(practiceLine(text(7), 'fr')).toBe(
			text(7)
				.segments.fr.map((segment) => segment.text)
				.join(' ')
		);
	});
});

describe('practiceWordsText (owner, 12.13e: "if user selects lets say 25 words we only show the first 25 words")', () => {
	it("gives the text's first 25 words, one line, as the line under it counts them", () => {
		const words = practiceWordsText(7, 'en', 25);

		expect(wordsIn(words)).toBe(25);
		expect(practiceLine(text(7), 'en').startsWith(words)).toBe(true);
	});

	it('goes on into the next texts for more words than the text has, as many as it takes (owner: "we would add another practice text")', () => {
		const words = practiceWordsText(7, 'en', 100);
		// the texts from 7 on, one line (7 has 50 words and 8 has 49, so 100
		// take one of 9's too)
		const from7 = practiceTextsFrom(7)
			.map((each) => practiceLine(each, 'en'))
			.join(' ');

		expect(wordsIn(words)).toBe(100);
		expect(words.startsWith(`${practiceLine(text(7), 'en')} `)).toBe(true);
		expect(from7.startsWith(words)).toBe(true);
		expect(words).toContain(practiceLine(text(8), 'en'));
	});

	it('counts words as the line does in French, a colon or a guillemet no word', () => {
		for (const count of [10, 25, 50, 100]) {
			expect(wordsIn(practiceWordsText(3, 'fr', count))).toBe(count);
		}
	});

	it('goes on to the first text after the last', () => {
		const words = practiceWordsText(20, 'en', 100);

		expect(words.startsWith(`${practiceLine(text(20), 'en')} `)).toBe(true);
		expect(words).toContain(practiceLine(text(1), 'en').split(' ')[0]);
	});
});

describe('timedPracticeText (owner, 12.13e: "type 1 practice, then if one is finished and time is still not up we can type another")', () => {
	it('starts with the text, then the next ones, one line, reaching TIMED_CHUNK characters', () => {
		const timed = timedPracticeText(7, 'en');

		expect(timed.length).toBeGreaterThanOrEqual(TIMED_CHUNK);
		expect(timed.startsWith(`${practiceLine(text(7), 'en')} `)).toBe(true);
		expect(timed).toContain(practiceLine(text(8), 'en'));
	});
});

describe('growTimedPractice (12.13e)', () => {
	/** The texts from 7 on, twice round: longer than any grown test here. */
	const sequence = prepared(
		[...practiceTextsFrom(7), ...practiceTextsFrom(7)]
			.map((each) => practiceLine(each, 'en'))
			.join(' ')
	).graphemes.join('');

	it('grows by the next texts once fewer than TIMED_AHEAD characters are left, as often as needed', () => {
		const start = createRun(prepared(timedPracticeText(7, 'en')), TIMED);
		const near = typeTo(
			start,
			start.prepared.graphemes.length - TIMED_AHEAD + 1
		);
		const once = growTimedPractice(near, 7, 'en');
		const again = growTimedPractice(
			typeTo(once, once.prepared.graphemes.length - TIMED_AHEAD + 1),
			7,
			'en'
		);

		for (const [before, after] of [
			[near, once],
			[once, again],
		]) {
			expect(after.prepared.graphemes.length).toBeGreaterThan(
				before.prepared.graphemes.length
			);
			// the texts from 7 on, in order, whatever it grew from
			expect(sequence.startsWith(after.prepared.graphemes.join(''))).toBe(true);
		}
	});

	it('leaves a run with room ahead, and an untimed one, as they are', () => {
		const start = createRun(prepared(timedPracticeText(7, 'en')), TIMED);
		const untimed = createRun(prepared(timedPracticeText(7, 'en')), UNTIMED);

		expect(growTimedPractice(start, 7, 'en')).toBe(start);
		const nearEnd = typeTo(
			untimed,
			untimed.prepared.graphemes.length - TIMED_AHEAD + 1
		);
		expect(growTimedPractice(nearEnd, 7, 'en')).toBe(nearEnd);
	});
});
