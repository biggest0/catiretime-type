/**
 * The typing engine (plan 8.4): a run, and what each event does to it. Pure
 * functions: no DOM, no React, no clock (each event carries its time). So
 * far typing forward in lenient mode (8.4a); deleting comes in 8.4b, strict
 * mode in 8.4c.
 */

import type {
	CharState,
	EngineEvent,
	PreparedText,
	RunOptions,
	RunState,
} from '@/types/typingTypes';
import { matches } from '@/utils/typing/match';
import { splitGraphemes } from '@/utils/typing/prepareText';

/**
 * Starts a run of a prepared text: idle, every character pending, the
 * cursor at the start.
 *
 * @param prepared - The text, from `prepareText`.
 * @param options - The run's settings.
 * @returns The new run.
 */
export function createRun(
	prepared: PreparedText,
	options: RunOptions
): RunState {
	return {
		prepared,
		options,
		status: 'idle',
		index: 0,
		states: prepared.graphemes.map((): CharState => 'pending'),
		keystrokes: [],
		startedAt: null,
		endedAt: null,
	};
}

/**
 * Types text at the cursor, lenient: each grapheme in turn is marked correct
 * or incorrect (`matches`), logged, and the cursor moves on either way. The
 * first insert starts the run; passing the last character finishes it.
 * What comes after the last character is dropped.
 *
 * @param state - The run, not finished.
 * @param text - What was typed: one key, or more (a composition's end).
 * @param t - When, in milliseconds.
 * @returns The run afterwards, or the same run for an empty insert.
 */
function insert(state: RunState, text: string, t: number): RunState {
	const typedGraphemes = splitGraphemes(text);
	if (typedGraphemes.length === 0) return state;

	const { graphemes } = state.prepared;
	// copies: the run given is never changed
	const states = [...state.states];
	const keystrokes = [...state.keystrokes];
	let index = state.index;

	for (const typed of typedGraphemes) {
		if (index >= graphemes.length) break;
		const expected = graphemes[index];
		const correct = matches(expected, typed, state.options);
		states[index] = correct ? 'correct' : 'incorrect';
		keystrokes.push({ t, index, expected, typed, correct });
		index += 1;
	}

	const finished = index >= graphemes.length;
	return {
		...state,
		status: finished ? 'finished' : 'running',
		index,
		states,
		keystrokes,
		startedAt: state.startedAt ?? t,
		endedAt: finished ? t : null,
	};
}

/**
 * Applies one event to a run. A finished run, and a text with nothing to
 * type, take no more events: the same run comes back.
 *
 * @param state - The run.
 * @param event - What the input sent, with its time.
 * @returns The run afterwards: a new object, the one given unchanged.
 */
export function applyEvent(state: RunState, event: EngineEvent): RunState {
	if (state.status === 'finished' || state.prepared.graphemes.length === 0) {
		return state;
	}
	return insert(state, event.text, event.t);
}
