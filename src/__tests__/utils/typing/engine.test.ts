import { describe, expect, it } from 'vitest';

import type {
	RunOptions,
	RunState,
	TextSegment,
	TypedKeystroke,
} from '@/types/typingTypes';
import { applyEvent, createRun, extendRun } from '@/utils/typing/engine';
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

/**
 * The typed keys in a run's log, without its deletions.
 *
 * @param state - The run.
 * @returns Its typed keys, in order.
 */
const typedKeys = (state: RunState) =>
	state.keystrokes.filter(
		(key): key is TypedKeystroke => key.type === 'insert'
	);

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
			{
				type: 'insert',
				t: 0,
				index: 0,
				expected: 'c',
				typed: 'c',
				correct: true,
			},
			{
				type: 'insert',
				t: 100,
				index: 1,
				expected: 'a',
				typed: 'x',
				correct: false,
			},
		]);
	});

	it('applies an insert of several characters one at a time, each at its time', () => {
		const state = type(run('cat'), ['ca', 10]);

		expect(state.index).toBe(2);
		expect(typedKeys(state).map(({ t, typed }) => [t, typed])).toEqual([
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

/**
 * Sends a deletion to a run.
 *
 * @param state - The run.
 * @param type - Backspace, or Alt+Backspace (a word).
 * @param t - When, in milliseconds; 0 by default.
 * @returns The run afterwards.
 */
const deleteBack = (
	state: RunState,
	type: 'deleteBackward' | 'deleteWordBackward',
	t = 0
) => applyEvent(state, { type, t });

/**
 * What's left before the cursor.
 *
 * @param state - The run.
 * @returns The text from the start to the cursor.
 */
const beforeCursor = (state: RunState) =>
	state.prepared.graphemes.slice(0, state.index).join('');

describe('applyEvent: deleting, lenient (plan 8.4b)', () => {
	it('Backspace moves back one character and makes it pending', () => {
		const state = deleteBack(type(run('cat'), ['ca', 7]), 'deleteBackward');

		expect(state).toMatchObject({
			status: 'running',
			index: 1,
			states: ['correct', 'pending', 'pending'],
			startedAt: 7,
		});
	});

	it('Backspace at the start does nothing (so nothing is logged)', () => {
		const idle = run('cat');
		const backAtStart = deleteBack(type(idle, ['c', 0]), 'deleteBackward');

		expect(deleteBack(idle, 'deleteBackward')).toBe(idle);
		expect(deleteBack(backAtStart, 'deleteBackward')).toBe(backAtStart);
	});

	it('Backspace steps back over a line break', () => {
		const lines: TextSegment[] = [
			{ text: 'ab', breakAfter: 'line' },
			{ text: 'cd', breakAfter: 'end' },
		];

		const state = deleteBack(type(run(lines), ['ab\n', 0]), 'deleteBackward');

		expect(beforeCursor(state)).toBe('ab');
		expect(state.states[2]).toBe('pending');
	});

	it('logs a deletion: its kind, its time, and the cursor before and after (owner, 8.7a)', () => {
		const typed = type(run('cat'), ['ca', 0]);

		const state = deleteBack(typed, 'deleteBackward', 40);

		expect(state.keystrokes.slice(2)).toEqual([
			{ type: 'deleteBackward', t: 40, from: 2, to: 1 },
		]);
	});

	describe('retyping a deleted character', () => {
		it('wrong before, right now: corrected', () => {
			const wrong = type(run('cat'), ['cx', 0]);

			const state = type(deleteBack(wrong, 'deleteBackward'), ['a', 10]);

			expect(state.states).toEqual(['correct', 'corrected', 'pending']);
		});

		it('right before, right again: correct', () => {
			const right = type(run('cat'), ['ca', 0]);

			const state = type(deleteBack(right, 'deleteBackward'), ['a', 10]);

			expect(state.states[1]).toBe('correct');
		});

		it('wrong again: incorrect', () => {
			const wrong = type(run('cat'), ['cx', 0]);

			const state = type(deleteBack(wrong, 'deleteBackward'), ['y', 10]);

			expect(state.states[1]).toBe('incorrect');
		});

		it('corrected, deleted and typed right again: still corrected', () => {
			const corrected = type(
				deleteBack(type(run('cat'), ['cx', 0]), 'deleteBackward'),
				['a', 10]
			);

			const state = type(deleteBack(corrected, 'deleteBackward'), ['a', 20]);

			expect(state.states[1]).toBe('corrected');
		});
	});

	describe('Alt+Backspace: back to the start of the word (owner, 8.4b)', () => {
		it.each([
			['hello world', 'hello wor', 'hello '],
			// just after a space: the word before it and the space
			['hello world', 'hello ', ''],
			['one, two three', 'one, two', 'one, '],
			// ":" after a no-break space is a word of its own
			['mot\u00a0: oui', 'mot\u00a0:', 'mot\u00a0'],
		])('in %j, after %j, leaves %j', (text, typed, left) => {
			const state = deleteBack(
				type(run(text), [typed, 0]),
				'deleteWordBackward'
			);

			expect(beforeCursor(state)).toBe(left);
			expect(state.states.slice(state.index)).toEqual(
				state.states.slice(state.index).map(() => 'pending')
			);
		});

		it('goes back over a line break, as over a space', () => {
			const lines: TextSegment[] = [
				{ text: 'line one', breakAfter: 'line' },
				{ text: 'next', breakAfter: 'end' },
			];

			const state = deleteBack(
				type(run(lines), ['line one\n', 0]),
				'deleteWordBackward'
			);

			expect(beforeCursor(state)).toBe('line ');
		});

		it('logs the deletion with how far back it went', () => {
			const state = deleteBack(
				type(run('hello world'), ['hello wor', 0]),
				'deleteWordBackward',
				70
			);

			expect(state.keystrokes.at(-1)).toEqual({
				type: 'deleteWordBackward',
				t: 70,
				from: 9,
				to: 6,
			});
		});

		it('does nothing at the start', () => {
			const idle = run('cat');

			expect(deleteBack(idle, 'deleteWordBackward')).toBe(idle);
		});
	});

	it('ignores deletions once the run is finished', () => {
		const finished = type(run('ab'), ['ab', 0]);

		expect(deleteBack(finished, 'deleteBackward')).toBe(finished);
		expect(deleteBack(finished, 'deleteWordBackward')).toBe(finished);
	});

	it('never changes the run it is given', () => {
		const before = type(run('hello world'), ['hello wx', 0]);
		const copy = JSON.parse(JSON.stringify(before));

		deleteBack(before, 'deleteBackward');
		deleteBack(before, 'deleteWordBackward');

		expect(before).toEqual(copy);
	});
});

const STRICT: RunOptions = { ...LENIENT, errorMode: 'strict' };

describe('applyEvent: strict mode (plan 8.4c)', () => {
	it('marks a wrong key and waits on it: the cursor stays', () => {
		const state = type(run('cat', STRICT), ['x', 0]);

		expect(state).toMatchObject({
			status: 'running',
			index: 0,
			states: ['incorrect', 'pending', 'pending'],
			startedAt: 0,
		});
		expect(state.keystrokes).toEqual([
			{
				type: 'insert',
				t: 0,
				index: 0,
				expected: 'c',
				typed: 'x',
				correct: false,
			},
		]);
	});

	it('marks the character corrected when the right key comes, and moves on', () => {
		const state = type(run('cat', STRICT), ['x', 0], ['c', 10]);

		expect(state.index).toBe(1);
		expect(state.states).toEqual(['corrected', 'pending', 'pending']);
	});

	it('logs each wrong key on one character', () => {
		const state = type(run('cat', STRICT), ['x', 0], ['y', 5], ['c', 10]);

		expect(
			typedKeys(state).map(({ typed, correct }) => [typed, correct])
		).toEqual([
			['x', false],
			['y', false],
			['c', true],
		]);
	});

	it('marks a right key at once correct', () => {
		const state = type(run('cat', STRICT), ['c', 0]);

		expect(state.states[0]).toBe('correct');
	});

	it('waits on a wrong character inside an insert, then goes on', () => {
		const state = type(run('cat', STRICT), ['xca', 0]);

		expect(state.index).toBe(2);
		expect(state.states).toEqual(['corrected', 'correct', 'pending']);
	});

	it('finishes only when the last character is typed right', () => {
		const waiting = type(run('ab', STRICT), ['a', 0], ['x', 10]);
		expect(waiting).toMatchObject({
			status: 'running',
			index: 1,
			endedAt: null,
		});

		const finished = type(waiting, ['b', 20]);

		expect(finished).toMatchObject({
			status: 'finished',
			index: 2,
			states: ['correct', 'corrected'],
			endedAt: 20,
		});
	});

	it("waits at a break for Enter, with lineBreaks: 'enter'", () => {
		const lines: TextSegment[] = [
			{ text: 'ab', breakAfter: 'line' },
			{ text: 'c', breakAfter: 'end' },
		];

		const waiting = type(run(lines, STRICT), ['ab ', 0]);
		expect(waiting.index).toBe(2);
		expect(waiting.states[2]).toBe('incorrect');

		expect(type(waiting, ['\n', 5]).states[2]).toBe('corrected');
	});

	describe('deleting, as in lenient (owner, 8.4c)', () => {
		it('Backspace moves back over characters typed right', () => {
			const state = deleteBack(
				type(run('cat', STRICT), ['ca', 0]),
				'deleteBackward'
			);

			expect(state.index).toBe(1);
			expect(state.states).toEqual(['correct', 'pending', 'pending']);
		});

		it('Backspace on a waiting mistake moves back and clears its mark', () => {
			const waiting = type(run('cat', STRICT), ['c', 0], ['x', 5]);

			const state = deleteBack(waiting, 'deleteBackward');

			expect(state.index).toBe(0);
			expect(state.states).toEqual(['pending', 'pending', 'pending']);
		});

		it('Backspace at the start clears a waiting mistake, and the log remembers it', () => {
			const waiting = type(run('cat', STRICT), ['x', 0]);

			const cleared = deleteBack(waiting, 'deleteBackward');
			expect(cleared.index).toBe(0);
			expect(cleared.states[0]).toBe('pending');
			// it changed the run, so it's logged, though the cursor stayed
			expect(cleared.keystrokes.at(-1)).toEqual({
				type: 'deleteBackward',
				t: 0,
				from: 0,
				to: 0,
			});

			expect(type(cleared, ['c', 10]).states[0]).toBe('corrected');
		});

		it('Alt+Backspace on a waiting mistake goes to the start of the word and clears it', () => {
			// waiting on the "o" of "world"
			const waiting = type(
				run('hello world', STRICT),
				['hello w', 0],
				['x', 5]
			);

			const state = deleteBack(waiting, 'deleteWordBackward');

			expect(beforeCursor(state)).toBe('hello ');
			expect(state.states.slice(6)).toEqual(Array(5).fill('pending'));
		});
	});
});

describe('applyEvent: progress, the characters standing right each second (plan 8.5)', () => {
	it('starts with nothing noted', () => {
		expect(run('cat').progress).toEqual([]);
	});

	it('notes nothing within the first second', () => {
		const state = type(run('abcd'), ['a', 0], ['b', 400], ['c', 1000]);

		expect(state.progress).toEqual([]);
	});

	it('notes a second when the next key after it comes, a key on the mark counted in it', () => {
		// "c" at 1000 ends in second 1
		const state = type(
			run('abcdef'),
			['a', 0],
			['b', 500],
			['c', 1000],
			['d', 1500]
		);

		expect(state.progress).toEqual([3]);
	});

	it('repeats the count through a pause', () => {
		const state = type(run('abcdef'), ['a', 0], ['b', 500], ['c', 3500]);

		// seconds 1, 2 and 3 went by before "c": 2 characters stood right in each
		expect(state.progress).toEqual([2, 2, 2]);
	});

	it('counts corrected characters, not incorrect ones', () => {
		const wrong = type(run('abcdef'), ['a', 0], ['x', 200]);
		expect(type(wrong, ['c', 1500]).progress).toEqual([1]);

		const corrected = type(deleteBack(wrong, 'deleteBackward', 300), [
			'b',
			400,
		]);
		expect(type(corrected, ['c', 1500]).progress).toEqual([2]);
	});

	it('notes the seconds a deletion comes after too', () => {
		const typed = type(run('abcdef'), ['a', 0], ['b', 500]);

		expect(deleteBack(typed, 'deleteBackward', 2500).progress).toEqual([2, 2]);
	});
});

/** Lenient, timed: 3 seconds from the first key. */
const TIMED: RunOptions = { ...LENIENT, timeLimitMs: 3000 };

/**
 * Tells a run its time is up, as the page's clock will.
 *
 * @param state - The run.
 * @param t - When the clock said so, in milliseconds.
 * @returns The run afterwards.
 */
const timeUp = (state: RunState, t: number) =>
	applyEvent(state, { type: 'timeUp', t });

describe('applyEvent: a time limit (plan 12.2a)', () => {
	it('changes nothing for a run with no limit', () => {
		const typed = type(run('cat sat'), ['c', 0]);

		expect(timeUp(typed, 60_000)).toBe(typed);
	});

	it('changes nothing before the first key: the clock starts there', () => {
		const idle = run('cat sat', TIMED);

		expect(timeUp(idle, 5000)).toBe(idle);
	});

	it('changes nothing before the limit', () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000]);

		expect(timeUp(typed, 3999)).toBe(typed);
	});

	it('finishes the run at the limit, and logs it', () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000], ['a', 1500]);
		const ended = timeUp(typed, 4000);

		expect(ended).toMatchObject({
			status: 'finished',
			index: 2,
			startedAt: 1000,
			endedAt: 4000,
		});
		expect(ended.states.slice(0, 3)).toEqual(['correct', 'correct', 'pending']);
		expect(ended.keystrokes.at(-1)).toEqual({ type: 'timeUp', t: 4000 });
	});

	it("ends at the limit when the page's clock says so late", () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000]);
		const ended = timeUp(typed, 4016);

		expect(ended.endedAt).toBe(4000);
		expect(ended.keystrokes.at(-1)).toEqual({ type: 'timeUp', t: 4000 });
	});

	it('counts a key just before the limit', () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000], ['a', 3999]);

		expect(typed).toMatchObject({ status: 'running', index: 2 });
	});

	it('drops a key at the limit or after it, the run finished at the limit', () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000]);

		for (const t of [4000, 4010]) {
			const late = type(typed, ['a', t]);

			expect(late).toMatchObject({
				status: 'finished',
				index: 1,
				endedAt: 4000,
			});
			expect(typedKeys(late)).toHaveLength(1);
			expect(late.keystrokes.at(-1)).toEqual({ type: 'timeUp', t: 4000 });
		}
	});

	it('drops a deletion after the limit too', () => {
		const typed = type(run('cat sat', TIMED), ['c', 1000], ['a', 1500]);
		const late = deleteBack(typed, 'deleteBackward', 4100);

		expect(late).toMatchObject({ status: 'finished', index: 2, endedAt: 4000 });
		expect(late.keystrokes.map(({ type }) => type)).toEqual([
			'insert',
			'insert',
			'timeUp',
		]);
	});

	it('notes the progress up to the limit, not to a late clock', () => {
		// seconds from the first key: 1 noted at "t" (2 right), 2 at the limit
		const typed = type(
			run('cat sat', TIMED),
			['c', 1000],
			['a', 1500],
			['t', 2500]
		);

		expect(timeUp(typed, 5100).progress).toEqual([2, 3]);
	});

	it("keeps strict mode's waiting mistake as it stands", () => {
		const typed = type(run('cat sat', { ...TIMED, errorMode: 'strict' }), [
			'c',
			1000,
		]);
		const waiting = type(typed, ['x', 2000]);

		expect(timeUp(waiting, 4000).states.slice(0, 2)).toEqual([
			'correct',
			'incorrect',
		]);
	});

	it('finishes when the text runs out first, as a run with no limit', () => {
		const done = type(run('cat', TIMED), ['c', 1000], ['a', 1200], ['t', 1400]);

		expect(done).toMatchObject({ status: 'finished', endedAt: 1400 });
		expect(typedKeys(done)).toHaveLength(done.keystrokes.length);
		expect(timeUp(done, 4000)).toBe(done);
	});
});

describe('extendRun: a text that grows (plan 12.2b)', () => {
	it('adds the text after a space, nothing before it moved', () => {
		const typed = type(run('as df', TIMED), ['a', 1000], ['x', 1200]);
		const longer = extendRun(typed, 'fd sa');

		expect(longer.prepared.graphemes.join('')).toBe('as df fd sa');
		expect(longer.states).toEqual([
			...typed.states,
			...Array(6).fill('pending'),
		]);
		expect(longer).toMatchObject({
			status: 'running',
			index: 2,
			startedAt: 1000,
			keystrokes: typed.keystrokes,
			progress: typed.progress,
		});
		// the run given unchanged
		expect(typed.prepared.graphemes.join('')).toBe('as df');
	});

	it("gives the new text's words their places", () => {
		const longer = extendRun(run('as df'), 'fd sa');

		expect(longer.prepared.words).toEqual([
			{ start: 0, end: 2 },
			{ start: 3, end: 5 },
			{ start: 6, end: 8 },
			{ start: 9, end: 11 },
		]);
		expect(longer.prepared.breaks).toEqual([]);
	});

	it('keeps the breaks already there', () => {
		const lines = run([
			{ text: 'as', breakAfter: 'line' },
			{ text: 'df', breakAfter: 'end' },
		]);

		expect(extendRun(lines, 'fd').prepared.breaks).toEqual(
			lines.prepared.breaks
		);
	});

	it("prepares the text with the run's typography", () => {
		const relaxed = extendRun(run('as'), 'œuf');
		const exact = extendRun(
			run('as', { ...LENIENT, typography: 'exact' }),
			'œuf'
		);

		expect(relaxed.prepared.graphemes.join('')).toBe('as oeuf');
		expect(exact.prepared.graphemes.join('')).toBe('as œuf');
	});

	it('types on past where the text ended', () => {
		const typed = type(run('as', TIMED), ['a', 1000]);
		const onward = type(
			extendRun(typed, 'df'),
			['s', 1200],
			[' ', 1400],
			['d', 1600]
		);

		expect(onward).toMatchObject({ status: 'running', index: 4 });
		expect(onward.states.slice(0, 4)).toEqual([
			'correct',
			'correct',
			'correct',
			'correct',
		]);
	});

	it('adds nothing to a finished run, or for a text with nothing to type', () => {
		const done = type(run('as'), ['a', 0], ['s', 100]);
		const typed = type(run('as df'), ['a', 0]);

		expect(extendRun(done, 'df')).toBe(done);
		expect(extendRun(typed, '')).toBe(typed);
		expect(extendRun(typed, ' \n ')).toBe(typed);
	});

	it('starts an empty text with no space before', () => {
		expect(extendRun(run(''), 'as').prepared.graphemes).toEqual(['a', 's']);
	});
});

/**
 * Plays a run's log into a new run of the same text, as the server will
 * (Phase 13): each entry back into the event it came from.
 *
 * @param state - A run.
 * @returns The new run, after every entry of the log.
 */
function replay(state: RunState): RunState {
	return state.keystrokes.reduce(
		(current, entry) =>
			applyEvent(
				current,
				entry.type === 'insert'
					? { type: 'insert', text: entry.typed, t: entry.t }
					: { type: entry.type, t: entry.t }
			),
		createRun(state.prepared, state.options)
	);
}

/**
 * Numbers that look random but are the same on every test run (a linear
 * congruential generator), so a failure can be run again.
 *
 * @param seed - Where the sequence starts.
 * @returns A function giving the next number, from 0 to under 1.
 */
function seeded(seed: number): () => number {
	let current = seed;
	return () => {
		current = (current * 1103515245 + 12345) % 2147483648;
		return current / 2147483648;
	};
}

describe('the log replays to the same run (owner, 8.7a: what the server will recompute from)', () => {
	it('a run with a wrong key, a Backspace, a word deletion and keys sent together', () => {
		// "x" for the "w" of "two", fixed; then "s" deleted with its word
		const fixed = type(
			deleteBack(
				type(run('one two six'), ['one tx', 0]),
				'deleteBackward',
				500
			),
			['w', 900],
			['o s', 1300]
		);
		const finished = type(deleteBack(fixed, 'deleteWordBackward', 1700), [
			'six',
			2200,
		]);

		expect(finished.status).toBe('finished');
		expect(finished.keystrokes.map(({ type }) => type)).toEqual([
			...Array(6).fill('insert'),
			'deleteBackward',
			...Array(4).fill('insert'),
			'deleteWordBackward',
			...Array(3).fill('insert'),
		]);
		expect(replay(finished)).toEqual(finished);
	});

	it('a timed run, ended by its time (plan 12.2a)', () => {
		const typed = type(
			run('cat sat on', TIMED),
			['c', 1000],
			['x', 1400],
			['a', 2600]
		);
		const ended = timeUp(deleteBack(typed, 'deleteBackward', 3100), 4030);

		expect(ended.status).toBe('finished');
		expect(replay(ended)).toEqual(ended);
	});

	it('a timed run whose text grew while it was typed (plan 12.2b)', () => {
		const typed = type(run('as df', TIMED), ['a', 1000], ['x', 1300]);
		const grown = type(
			extendRun(deleteBack(typed, 'deleteBackward', 1500), 'sa'),
			['s', 1700],
			[' d', 2000]
		);
		const ended = timeUp(extendRun(grown, 'fd'), 4000);

		expect(ended.prepared.graphemes.join('')).toBe('as df sa fd');
		expect(replay(ended)).toEqual(ended);
	});

	it.each([
		LENIENT,
		STRICT,
		// ended by their time, most of them (plan 12.2a)
		{ ...LENIENT, timeLimitMs: 2000 },
		{ ...STRICT, timeLimitMs: 2000 },
	])('300 random finished runs, $errorMode, limit $timeLimitMs', (options) => {
		const random = seeded(8);
		const segments: TextSegment[] = [
			{ text: 'the cat sat on', breakAfter: 'line' },
			{ text: 'a warm mat', breakAfter: 'end' },
		];

		for (let n = 0; n < 300; n += 1) {
			let state = run(segments, options);
			let t = 0;
			while (state.status !== 'finished') {
				t += 50 + Math.floor(random() * 400);
				const roll = random();
				const next = state.prepared.graphemes[state.index];
				if (roll < 0.1) state = deleteBack(state, 'deleteBackward', t);
				else if (roll < 0.14)
					state = deleteBack(state, 'deleteWordBackward', t);
				else if (roll < 0.26) state = type(state, ['x', t]);
				else if (roll < 0.3)
					state = type(state, [
						state.prepared.graphemes
							.slice(state.index, state.index + 2)
							.join(''),
						t,
					]);
				// the page's clock, early or late (a run with no limit ignores it)
				else if (roll < 0.34) state = timeUp(state, t);
				else state = type(state, [next, t]);
			}

			expect(replay(state)).toEqual(state);
		}
	});
});
