import { describe, expect, it } from 'vitest';

import type { RunState } from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import {
	clockText,
	liveAccuracy,
	LIVE_WPM_AFTER_MS,
	liveWpm,
	progressFraction,
	progressPercent,
} from '@/utils/typing/liveFigures';
import { runMetrics } from '@/utils/typing/metrics';
import { prepareText } from '@/utils/typing/prepareText';

/** Stands for Backspace among the keys given to `runOf`. */
const BACKSPACE = '\b';

/**
 * A lenient run of a text with some keys typed, one a second.
 *
 * @param text - The text.
 * @param keys - What's typed, one key each (`BACKSPACE` deletes).
 * @returns The run.
 */
function runOf(text: string, keys: string[] = []): RunState {
	const start = createRun(prepareText([{ text, breakAfter: 'end' }], 'exact'), {
		errorMode: 'lenient',
		typography: 'exact',
		lineBreaks: 'enter',
	});
	return keys.reduce<RunState>(
		(run, key, i) =>
			applyEvent(
				run,
				key === BACKSPACE
					? { type: 'deleteBackward', t: i * 1000 }
					: { type: 'insert', text: key, t: i * 1000 }
			),
		start
	);
}

describe('liveWpm', () => {
	it('gives nothing before the first key', () => {
		expect(liveWpm(runOf('abc'), 5000)).toBeNull();
	});

	it(`gives nothing in the first ${LIVE_WPM_AFTER_MS / 1000} seconds: a tiny time swings wildly`, () => {
		const run = runOf('abcdefghij', ['a', 'b']);

		expect(liveWpm(run, LIVE_WPM_AFTER_MS - 1)).toBeNull();
		expect(liveWpm(run, LIVE_WPM_AFTER_MS)).not.toBeNull();
	});

	it('counts the characters that stand right, over the time so far', () => {
		// 10 right characters in 3 s: 10 × 60,000 ÷ (5 × 3,000) = 40
		const run = runOf('abcdefghijklm', [...'abcdefghij']);

		expect(liveWpm(run, 3000)).toBe(40);
	});

	it('leaves out the characters typed wrong', () => {
		// 5 right, 5 wrong, in 3 s: 5 × 60,000 ÷ 15,000 = 20
		const run = runOf('abcdefghijklm', [...'abcdeXXXXX']);

		expect(liveWpm(run, 3000)).toBe(20);
	});

	it('counts a character corrected after a mistake', () => {
		let run = runOf('abcdefghijklm', [...'abcdefghiX']);
		run = applyEvent(run, { type: 'deleteBackward', t: 10_000 });
		run = applyEvent(run, { type: 'insert', text: 'j', t: 11_000 });

		expect(run.states[9]).toBe('corrected');
		expect(liveWpm(run, 3000)).toBe(40);
	});

	it('shows the result’s own WPM once the run is finished', () => {
		const run = runOf('ab cd', [...'ab cX']);
		const metrics = runMetrics(run);

		expect(run.status).toBe('finished');
		expect(liveWpm(run, run.endedAt! - run.startedAt!)).toBe(
			Math.round(metrics!.netWpm)
		);
	});
});

describe('liveAccuracy (plan 10e)', () => {
	it('gives nothing before the first key', () => {
		expect(liveAccuracy(runOf('abc'))).toBeNull();
	});

	it('counts the right keys out of every key typed', () => {
		// x for a (wrong), b for b (right)
		expect(liveAccuracy(runOf('abc', ['x', 'b']))).toBe(50);
	});

	it('counts a deletion in nothing, and a key fixed later still as wrong once', () => {
		// x (wrong), Backspace, a (right): 1 right key of 2
		expect(liveAccuracy(runOf('abc', ['x', BACKSPACE, 'a']))).toBe(50);
	});

	it("is the result's own accuracy at the finish", () => {
		const run = runOf('abc', ['a', 'x', 'c']);

		expect(run.status).toBe('finished');
		expect(liveAccuracy(run)).toBe(runMetrics(run)!.accuracy);
	});
});

describe('progressPercent', () => {
	it('is 0 at the start, and for no text', () => {
		expect(progressPercent(runOf('abc'))).toBe(0);
		expect(
			progressPercent(
				createRun(prepareText([], 'exact'), {
					errorMode: 'lenient',
					typography: 'exact',
					lineBreaks: 'enter',
				})
			)
		).toBe(0);
	});

	it('gives how far the caret has got, in whole percents rounded down', () => {
		expect(progressPercent(runOf('abc', ['a']))).toBe(33);
		expect(progressPercent(runOf('abc', ['a', 'b']))).toBe(66);
	});

	it('says 100 only once the last character is typed', () => {
		const text = 'a'.repeat(200);

		expect(progressPercent(runOf(text, [...'a'.repeat(199)]))).toBe(99);
		expect(progressPercent(runOf(text, [...text]))).toBe(100);
	});
});

describe('progressFraction', () => {
	it('is 0 at the start, and for no text', () => {
		expect(progressFraction(runOf('abc'))).toBe(0);
		expect(
			progressFraction(
				createRun(prepareText([], 'exact'), {
					errorMode: 'lenient',
					typography: 'exact',
					lineBreaks: 'enter',
				})
			)
		).toBe(0);
	});

	it('gives how far the caret has got, exactly, so the bar fills smoothly', () => {
		expect(progressFraction(runOf('abcd', ['a']))).toBe(0.25);
	});

	it('is 1 once the last character is typed', () => {
		expect(progressFraction(runOf('ab', ['a', 'b']))).toBe(1);
	});
});

describe('clockText', () => {
	it.each([
		[0, '0:00'],
		[999, '0:00'],
		[12_345, '0:12'],
		[65_000, '1:05'],
		[3_600_000, '60:00'],
	])('writes %i ms as %s', (ms, text) => {
		expect(clockText(ms)).toBe(text);
	});
});
