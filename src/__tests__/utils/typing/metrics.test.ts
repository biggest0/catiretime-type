import { describe, expect, it } from 'vitest';

import type {
	EngineEvent,
	RunMetrics,
	RunOptions,
	RunState,
} from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { runMetrics } from '@/utils/typing/metrics';
import { prepareText } from '@/utils/typing/prepareText';

const LENIENT: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
};
const STRICT: RunOptions = { ...LENIENT, errorMode: 'strict' };

/**
 * A key and when it's pressed, in ms: a character, Backspace or
 * Alt+Backspace.
 */
type Key = [string, number];

/**
 * The event a key sends.
 *
 * @param key - A character, `'Backspace'` or `'Alt+Backspace'`.
 * @param t - When, in milliseconds.
 * @returns The engine's event.
 */
function eventOf(key: string, t: number): EngineEvent {
	if (key === 'Backspace') return { type: 'deleteBackward', t };
	if (key === 'Alt+Backspace') return { type: 'deleteWordBackward', t };
	return { type: 'insert', text: key, t };
}

/**
 * Types a text key by key and returns the run.
 *
 * @param text - The text, one segment.
 * @param keys - Each key and its time; `'Backspace'` deletes back one,
 *   `'Alt+Backspace'` a word.
 * @param options - The run's settings; lenient by default.
 * @returns The run afterwards.
 */
function play(text: string, keys: Key[], options = LENIENT): RunState {
	let state = createRun(
		prepareText([{ text, breakAfter: 'end' }], options.typography),
		options
	);
	for (const [key, t] of keys) state = applyEvent(state, eventOf(key, t));
	return state;
}

/**
 * Keys typing a text right at a steady pace.
 *
 * @param text - The text.
 * @param every - Milliseconds between keys.
 * @returns One key per character, the first at 0.
 */
const steady = (text: string, every: number): Key[] =>
	[...text].map((character, i) => [character, i * every]);

/**
 * A finished run's metrics; fails the test when there are none.
 *
 * @param state - The run.
 * @returns Its metrics.
 */
function metricsOf(state: RunState): RunMetrics {
	const metrics = runMetrics(state);
	if (metrics === null) throw new Error('expected metrics');
	return metrics;
}

describe('runMetrics: when there is a score', () => {
	it('gives nothing for a run not finished', () => {
		expect(runMetrics(play('abc', [['a', 0]]))).toBeNull();
	});

	it('gives nothing under one second, and a score from one second', () => {
		expect(
			runMetrics(
				play('ab', [
					['a', 0],
					['b', 999],
				])
			)
		).toBeNull();
		expect(
			runMetrics(
				play('ab', [
					['a', 0],
					['b', 1000],
				])
			)
		).not.toBeNull();
	});
});

describe('runMetrics: the numbers', () => {
	it('a perfect run at a steady pace', () => {
		// 13 keys, one every 250 ms: 3 seconds
		const metrics = metricsOf(
			play('abcdefghijklm', steady('abcdefghijklm', 250))
		);

		expect(metrics).toMatchObject({
			durationMs: 3000,
			netWpm: 52,
			rawWpm: 52,
			accuracy: 100,
			consistency: 100,
			chars: { correct: 13, incorrect: 0, corrected: 0, keystrokes: 13 },
			missedChars: {},
		});
		// each second, 4 keys (the first key starts the clock): 48 WPM
		expect(metrics.wpmSeries.raw).toEqual([48, 48, 48]);
		// 5 and 9 characters right at seconds 1 and 2, then the result
		expect(metrics.wpmSeries.net).toEqual([60, 54, 52]);
	});

	it('lenient, with one mistake fixed and one left', () => {
		const metrics = metricsOf(
			play('abcde', [
				['a', 0],
				['x', 1000],
				['Backspace', 1500],
				['b', 2000],
				['c', 2500],
				['z', 3000],
				['e', 6000],
			])
		);

		expect(metrics).toMatchObject({
			durationMs: 6000,
			// a, b (corrected), c and e: 4 characters in 0.1 minute
			netWpm: 8,
			// 6 keys typed, the wrong and deleted ones too
			rawWpm: 12,
			chars: { correct: 3, incorrect: 1, corrected: 1, keystrokes: 6 },
			missedChars: { b: 1, d: 1 },
		});
		expect(metrics.accuracy).toBeCloseTo((4 / 6) * 100);
		expect(metrics.wpmSeries.raw).toEqual([12, 12, 24, 0, 0, 12]);
		// the raw WPM's average is 10, its spread (population) the square
		// root of 68
		expect(metrics.consistency).toBeCloseTo(100 * (1 - Math.sqrt(68) / 10));
		expect(metrics.wpmSeries.net).toEqual([12, 12, 12, 9, 7.2, 8]);
	});

	it('strict: every character ends right, and each wrong key counts against accuracy', () => {
		const metrics = metricsOf(
			play(
				'ab',
				[
					['a', 0],
					['x', 500],
					['b', 1000],
				],
				STRICT
			)
		);

		expect(metrics).toMatchObject({
			netWpm: 24,
			rawWpm: 36,
			chars: { correct: 1, incorrect: 0, corrected: 1, keystrokes: 3 },
			missedChars: { b: 1 },
		});
		expect(metrics.accuracy).toBeCloseTo((2 / 3) * 100);
	});

	it('counts typed keys only: the deletions in the log change no number (owner, 8.7a)', () => {
		// "x" for the "c" of "cd", taken back with Alt+Backspace
		const state = play('ab cd', [
			['a', 0],
			['b', 250],
			[' ', 500],
			['x', 750],
			['Alt+Backspace', 1000],
			['c', 1250],
			['d', 1500],
		]);
		const metrics = metricsOf(state);

		expect(state.keystrokes).toHaveLength(7);
		expect(metrics).toMatchObject({
			durationMs: 1500,
			// a, b, the space, c (corrected) and d: 5 characters in 1.5 s
			netWpm: 40,
			// 6 keys typed, the deletion not among them
			rawWpm: 48,
			chars: { correct: 4, incorrect: 0, corrected: 1, keystrokes: 6 },
			missedChars: { c: 1 },
		});
		expect(metrics.accuracy).toBeCloseTo((5 / 6) * 100);
		// one point: the 5 keys after the first, over the whole 1.5 s
		expect(metrics.wpmSeries.raw).toEqual([40]);
	});
});

describe('runMetrics: the per-second points (owner, 8.5)', () => {
	it('adds what follows the last full second to it, so no point is a spike', () => {
		// 3.6 s: 2 seconds, then 3 keys over the last 1.6 s
		const metrics = metricsOf(
			play('abcdefgh', [
				['a', 0],
				['b', 500],
				['c', 1000],
				['d', 1500],
				['e', 2000],
				['f', 2500],
				['g', 3000],
				['h', 3600],
			])
		);

		expect(metrics.wpmSeries.raw).toHaveLength(3);
		expect(metrics.wpmSeries.raw.slice(0, 2)).toEqual([24, 24]);
		expect(metrics.wpmSeries.raw[2]).toBeCloseTo(3 / 5 / (1.6 / 60));
	});

	it("ends the net line on the run's net WPM", () => {
		const metrics = metricsOf(play('abcdefgh', steady('abcdefgh', 520)));

		expect(metrics.wpmSeries.net.at(-1)).toBe(metrics.netWpm);
		expect(metrics.wpmSeries.net).toHaveLength(metrics.wpmSeries.raw.length);
	});

	it('holds consistency at 0 for a very uneven rhythm', () => {
		// a long pause, then everything at once
		const metrics = metricsOf(
			play('abcde', [
				['a', 0],
				['b', 3100],
				['c', 3200],
				['d', 3300],
				['e', 3400],
			])
		);

		expect(metrics.consistency).toBe(0);
	});
});

describe('runMetrics: the slowest words (owner, 8.5)', () => {
	it('times each word from the key before it, per character', () => {
		const metrics = metricsOf(
			play('the cat', [
				['t', 0],
				['h', 200],
				['e', 400],
				[' ', 600],
				['c', 800],
				['a', 1000],
				['t', 1200],
			])
		);

		// "cat": from the space (600) to its "t" (1200); "the" has no key before it
		expect(metrics.slowestWords).toEqual([
			{ start: 4, end: 7, text: 'cat', msPerChar: 200 },
			{ start: 0, end: 3, text: 'the', msPerChar: 400 / 3 },
		]);
	});

	it('counts the time spent fixing a word', () => {
		const metrics = metricsOf(
			play('the cat', [
				['t', 0],
				['h', 200],
				['e', 400],
				[' ', 600],
				['c', 800],
				['x', 1000],
				['Backspace', 1200],
				['a', 1500],
				['t', 1700],
			])
		);

		expect(metrics.slowestWords[0]).toMatchObject({
			text: 'cat',
			msPerChar: 1100 / 3,
		});
	});

	it('lists the five slowest, slowest first (a tie in text order)', () => {
		// one-letter words; the gap before each: a 0, b 100, c 300, d 500,
		// e 200, f 800, g 100
		const metrics = metricsOf(
			play('a b c d e f g', [
				['a', 0],
				[' ', 100],
				['b', 200],
				[' ', 300],
				['c', 600],
				[' ', 700],
				['d', 1200],
				[' ', 1300],
				['e', 1500],
				[' ', 1600],
				['f', 2400],
				[' ', 2500],
				['g', 2600],
			])
		);

		expect(metrics.slowestWords.map(({ text }) => text)).toEqual([
			'f',
			'd',
			'c',
			'e',
			'b',
		]);
	});
});

/**
 * Types a timed run and ends it at its limit, as the page's clock will.
 *
 * @param text - The text, one segment.
 * @param keys - Each key and its time, the first at 0.
 * @param limitMs - The time limit.
 * @returns The run, finished at the limit.
 */
function timed(text: string, keys: Key[], limitMs: number): RunState {
	const typed = play(text, keys, { ...LENIENT, timeLimitMs: limitMs });
	return applyEvent(typed, { type: 'timeUp', t: limitMs });
}

describe('runMetrics: a timed run (plan 12.2a)', () => {
	it('runs to the limit: its duration, its points and its net line', () => {
		// 8 keys in 3 s, the text longer than what was typed
		const metrics = metricsOf(
			timed('abcdefghijklmnop', steady('abcdefgh', 400), 3000)
		);

		expect(metrics.durationMs).toBe(3000);
		expect(metrics.netWpm).toBeCloseTo((8 * 60_000) / (5 * 3000));
		expect(metrics.chars.keystrokes).toBe(8);
		expect(metrics.wpmSeries.raw).toHaveLength(3);
		expect(metrics.wpmSeries.net).toHaveLength(3);
		expect(metrics.wpmSeries.net.at(-1)).toBe(metrics.netWpm);
	});

	it('leaves the word it ended in out of the slowest words', () => {
		// "cat" half typed when the time is up
		const metrics = metricsOf(
			timed(
				'the cat sat',
				[
					['t', 0],
					['h', 200],
					['e', 400],
					[' ', 600],
					['c', 800],
					['a', 1000],
				],
				2000
			)
		);

		expect(metrics.slowestWords.map(({ text }) => text)).toEqual(['the']);
	});

	it('keeps a word typed to its end, without the space after it', () => {
		const metrics = metricsOf(
			timed('the cat sat', steady('the cat', 200), 2000)
		);

		expect(metrics.slowestWords.map(({ text }) => text)).toEqual([
			'cat',
			'the',
		]);
	});
});

it('never gives Infinity or NaN', () => {
	const runs = [
		play('abcdefghijklm', steady('abcdefghijklm', 250)),
		play('abcde', [
			['a', 0],
			['b', 3100],
			['c', 3200],
			['d', 3300],
			['e', 3400],
		]),
		play('ab', [
			['x', 0],
			['y', 1000],
		]),
	];

	for (const state of runs) {
		const { durationMs, netWpm, rawWpm, accuracy, consistency, wpmSeries } =
			metricsOf(state);
		for (const value of [
			durationMs,
			netWpm,
			rawWpm,
			accuracy,
			consistency,
			...wpmSeries.net,
			...wpmSeries.raw,
		]) {
			expect(Number.isFinite(value)).toBe(true);
		}
	}
});
