import { describe, expect, it } from 'vitest';

import type { RunOptions, RunState, TextSegment } from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

const LENIENT: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
};

/**
 * A new run of a text.
 *
 * @param text - One segment's text, or the segments.
 * @param options - The run's settings; lenient by default.
 * @returns The run, before anything is typed.
 */
function run(text: string | TextSegment[], options = LENIENT): RunState {
	const segments =
		typeof text === 'string' ? [{ text, breakAfter: 'end' as const }] : text;
	return createRun(prepareText(segments, options.typography), options);
}

/**
 * Types into a run: each insert in turn, at its time.
 *
 * @param state - The run.
 * @param inserts - Each insert's text and time, in milliseconds.
 * @returns The run afterwards.
 */
function type(state: RunState, ...inserts: [string, number][]): RunState {
	return inserts.reduce(
		(current, [text, t]) => applyEvent(current, { type: 'insert', text, t }),
		state
	);
}

describe('createRun', () => {
	it('starts idle: every character pending, the cursor at the start', () => {
		const state = run('cat');

		expect(state).toMatchObject({
			status: 'idle',
			index: 0,
			states: ['pending', 'pending', 'pending'],
			keystrokes: [],
			startedAt: null,
			endedAt: null,
		});
	});
});

describe('applyEvent: typing forward, lenient (plan 8.4a)', () => {
	it('starts the run at the first insert', () => {
		const state = type(run('cat'), ['c', 1000]);

		expect(state).toMatchObject({
			status: 'running',
			index: 1,
			states: ['correct', 'pending', 'pending'],
			startedAt: 1000,
			endedAt: null,
		});
	});

	it('finishes when the cursor passes the last character', () => {
		const state = type(run('cat'), ['c', 1000], ['a', 1200], ['t', 1500]);

		expect(state).toMatchObject({
			status: 'finished',
			index: 3,
			states: ['correct', 'correct', 'correct'],
			startedAt: 1000,
			endedAt: 1500,
		});
	});

	it('marks a wrong key and moves on', () => {
		const state = type(run('cat'), ['c', 0], ['x', 100]);

		expect(state.states).toEqual(['correct', 'incorrect', 'pending']);
		expect(state.index).toBe(2);
	});

	it('logs each typed character', () => {
		const state = type(run('cat'), ['c', 0], ['x', 100]);

		expect(state.keystrokes).toEqual([
			{ t: 0, index: 0, expected: 'c', typed: 'c', correct: true },
			{ t: 100, index: 1, expected: 'a', typed: 'x', correct: false },
		]);
	});

	it('applies an insert of several characters one at a time, each at its time', () => {
		const state = type(run('cat'), ['ca', 10]);

		expect(state.index).toBe(2);
		expect(state.keystrokes.map(({ t, typed }) => [t, typed])).toEqual([
			[10, 'c'],
			[10, 'a'],
		]);
	});

	it('counts an accented letter a keyboard sends in two parts as one', () => {
		// a dead key's "é" can arrive as "e" and a combining accent
		const state = type(run('caf\u00e9'), ['caf', 0], ['e\u0301', 50]);

		expect(state.status).toBe('finished');
		expect(state.states).toEqual(['correct', 'correct', 'correct', 'correct']);
		expect(state.keystrokes).toHaveLength(4);
	});

	it('drops what is typed past the end', () => {
		const state = type(run('ab'), ['abc', 5]);

		expect(state.status).toBe('finished');
		expect(state.index).toBe(2);
		expect(state.keystrokes).toHaveLength(2);
	});

	describe('a break', () => {
		const lines: TextSegment[] = [
			{ text: 'ab', breakAfter: 'line' },
			{ text: 'c', breakAfter: 'end' },
		];

		it('takes Enter', () => {
			const state = type(run(lines), ['ab', 0], ['\n', 1], ['c', 2]);

			expect(state.status).toBe('finished');
			expect(state.states[2]).toBe('correct');
		});

		it("takes a space with lineBreaks: 'space'", () => {
			const state = type(run(lines, { ...LENIENT, lineBreaks: 'space' }), [
				'ab ',
				0,
			]);

			expect(state.states[2]).toBe('correct');
		});

		it("marks a space wrong with lineBreaks: 'enter', and moves on", () => {
			const state = type(run(lines), ['ab ', 0]);

			expect(state.states[2]).toBe('incorrect');
			expect(state.index).toBe(3);
		});
	});

	it('ignores events once the run is finished', () => {
		const finished = type(run('ab'), ['ab', 0]);

		expect(applyEvent(finished, { type: 'insert', text: 'x', t: 9 })).toBe(
			finished
		);
	});

	it('ignores an insert with no characters', () => {
		const state = run('cat');

		expect(applyEvent(state, { type: 'insert', text: '', t: 5 })).toBe(state);
	});

	it('has nothing to type in an empty text', () => {
		const empty = run([]);

		expect(empty.status).toBe('idle');
		expect(applyEvent(empty, { type: 'insert', text: 'a', t: 0 })).toBe(empty);
	});

	it('never changes the run it is given', () => {
		const before = type(run('cat'), ['c', 0]);
		const copy = JSON.parse(JSON.stringify(before));

		type(before, ['x', 10], ['t', 20]);

		expect(before).toEqual(copy);
	});
});
