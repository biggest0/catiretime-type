import { act, renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { describe, expect, it } from 'vitest';

import { useTypingSession } from '@/hooks/useTypingSession';
import type { RunOptions, RunState, TextSegment } from '@/types/typingTypes';
import { extendRun } from '@/utils/typing/engine';

const OPTIONS: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
};

/**
 * A one-segment text.
 *
 * @param text - What to type.
 * @returns The text's segments, as the backend gives them.
 */
function textOf(text: string): TextSegment[] {
	return [{ text, breakAfter: 'end' }];
}

const AB = textOf('ab');

interface SessionProps {
	segments: readonly TextSegment[];
	options: RunOptions;
}

/**
 * Renders the hook with a text and its settings, changeable with
 * `rerender`.
 *
 * @param segments - The text.
 * @param options - The run's settings.
 * @returns `renderHook`'s result.
 */
function renderSession(segments: readonly TextSegment[], options = OPTIONS) {
	return renderHook(
		({ segments, options }: SessionProps) =>
			useTypingSession(segments, options),
		{ initialProps: { segments, options } }
	);
}

describe('useTypingSession', () => {
	it('starts idle, the text prepared with its typography', () => {
		const { result } = renderSession(textOf('a\u2026'));

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.prepared.graphemes).toEqual(['a', '.', '.', '.']);
		expect(result.current.metrics).toBeNull();
	});

	it('moves the run on with each event, and scores it once finished', () => {
		const { result } = renderSession(AB);

		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		expect(result.current.run.status).toBe('running');
		expect(result.current.run.index).toBe(1);
		expect(result.current.metrics).toBeNull();

		act(() => result.current.onEvent({ type: 'insert', text: 'b', t: 2000 }));
		expect(result.current.run.status).toBe('finished');
		expect(result.current.metrics).toMatchObject({
			durationMs: 2000,
			accuracy: 100,
		});
	});

	it('restarts the same text, prepared once', () => {
		const { result } = renderSession(AB);
		const prepared = result.current.run.prepared;
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		act(() => result.current.restart());

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.index).toBe(0);
		expect(result.current.run.keystrokes).toEqual([]);
		expect(result.current.run.prepared).toBe(prepared);
	});

	it('restarts when a setting changes mid-run (owner, 10c: 1)', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		rerender({ segments: AB, options: { ...OPTIONS, errorMode: 'strict' } });

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.index).toBe(0);
		expect(result.current.run.options.errorMode).toBe('strict');
	});

	it('prepares the text again when the typography changes', () => {
		const text = textOf('a\u2026');
		const { result, rerender } = renderSession(text);

		rerender({ segments: text, options: { ...OPTIONS, typography: 'exact' } });

		expect(result.current.run.prepared.graphemes).toEqual(['a', '\u2026']);
	});

	it('keeps a finished run when a setting changes: its results stay (owner, 10c: 2)', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		act(() => result.current.onEvent({ type: 'insert', text: 'b', t: 2000 }));
		const finished = result.current.run;

		rerender({ segments: AB, options: { ...OPTIONS, errorMode: 'strict' } });

		expect(result.current.run).toBe(finished);
		expect(result.current.metrics).not.toBeNull();
	});

	it('starts the next run with the settings that came after the finish', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		act(() => result.current.onEvent({ type: 'insert', text: 'b', t: 2000 }));
		rerender({ segments: AB, options: { ...OPTIONS, errorMode: 'strict' } });

		act(() => result.current.restart());

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.options.errorMode).toBe('strict');
	});

	it('prepares the text again for the next run when the typography changed after the finish', () => {
		const text = textOf('a\u2026');
		const { result, rerender } = renderSession(text);
		// relaxed: the ellipsis is typed as three dots
		for (const [i, key] of ['a', '.', '.', '.'].entries()) {
			act(() =>
				result.current.onEvent({ type: 'insert', text: key, t: i * 1000 })
			);
		}
		expect(result.current.run.status).toBe('finished');
		rerender({ segments: text, options: { ...OPTIONS, typography: 'exact' } });

		act(() => result.current.restart());

		expect(result.current.run.prepared.graphemes).toEqual(['a', '\u2026']);
	});

	it('never shows a run with the old settings after a Restart', () => {
		const shown: string[] = [];
		const { result, rerender } = renderHook(
			({ options }: { options: RunOptions }) => {
				const session = useTypingSession(AB, options);
				// each run the page commits, by its mode and status
				useLayoutEffect(() => {
					shown.push(`${session.run.options.errorMode} ${session.run.status}`);
				});
				return session;
			},
			{ initialProps: { options: OPTIONS } }
		);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		act(() => result.current.onEvent({ type: 'insert', text: 'b', t: 2000 }));
		rerender({ options: { ...OPTIONS, errorMode: 'strict' } });
		shown.length = 0;

		act(() => result.current.restart());

		expect(shown).toEqual(['strict idle']);
	});

	it('starts a new text at once, even after the finish', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		act(() => result.current.onEvent({ type: 'insert', text: 'b', t: 2000 }));

		// another language's text: the results were for the other one
		rerender({ segments: textOf('cd'), options: OPTIONS });

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.prepared.graphemes).toEqual(['c', 'd']);
	});

	it('starts the new text when the text changes', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		rerender({ segments: textOf('cd'), options: OPTIONS });

		expect(result.current.run.status).toBe('idle');
		expect(result.current.run.prepared.graphemes).toEqual(['c', 'd']);
	});

	it('keeps the run when the same settings come in a new object', () => {
		const { result, rerender } = renderSession(AB);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));
		const run = result.current.run;

		rerender({ segments: AB, options: { ...OPTIONS } });

		expect(result.current.run).toBe(run);
	});

	it('never shows the old run with a new text', () => {
		// what was on screen after each render, as committed
		const shown: string[] = [];
		const { rerender } = renderHook(
			({ segments }: { segments: readonly TextSegment[] }) => {
				const session = useTypingSession(segments, OPTIONS);
				const text = session.run.prepared.graphemes.join('');
				useLayoutEffect(() => {
					shown.push(text);
				});
				return session;
			},
			{ initialProps: { segments: AB } }
		);

		rerender({ segments: textOf('cd') });

		expect(shown).toEqual(['ab', 'cd']);
	});

	it("doesn't show the page again for an event that changes nothing", () => {
		let commits = 0;
		const { result } = renderHook(() => {
			const session = useTypingSession(AB, OPTIONS);
			useLayoutEffect(() => {
				commits += 1;
			});
			return session;
		});

		act(() => result.current.onEvent({ type: 'deleteBackward', t: 0 }));

		expect(commits).toBe(1);
	});

	it('moves one character per key in Strict Mode, which runs it twice', () => {
		const { result } = renderHook(() => useTypingSession(AB, OPTIONS), {
			reactStrictMode: true,
		});

		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		expect(result.current.run.index).toBe(1);
		expect(result.current.run.keystrokes).toHaveLength(1);
	});
});

/**
 * Grows a text once its first character is typed, as a timed test grows
 * near its end (plan 12.5g): `cd` after a space, once.
 *
 * @param run - The run after an event.
 * @returns The run with more text, or the same run.
 */
const growAfterFirst = (run: RunState) =>
	run.index >= 1 && run.prepared.graphemes.length === 2
		? extendRun(run, 'cd')
		: run;

describe('useTypingSession, a text that grows (plan 12.5g)', () => {
	it('grows the run after each event, as the caller says', () => {
		const { result } = renderHook(() =>
			useTypingSession(AB, OPTIONS, growAfterFirst)
		);

		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		expect(result.current.run.prepared.graphemes.join('')).toBe('ab cd');
		expect(result.current.run.index).toBe(1);
	});

	it('restarts from the text as it began, not the grown one (12.4c: 5a)', () => {
		const { result } = renderHook(() =>
			useTypingSession(AB, OPTIONS, growAfterFirst)
		);
		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		act(() => result.current.restart());

		expect(result.current.run.prepared.graphemes.join('')).toBe('ab');
		expect(result.current.run.status).toBe('idle');
	});

	it('adds nothing without a way to grow', () => {
		const { result } = renderSession(AB);

		act(() => result.current.onEvent({ type: 'insert', text: 'a', t: 0 }));

		expect(result.current.run.prepared.graphemes.join('')).toBe('ab');
	});
});
