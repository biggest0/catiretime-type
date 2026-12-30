/**
 * The typing engine (plan 8.4): a run, and what each event does to it. Pure
 * functions: no DOM, no React, no clock (each event carries its time). Two
 * modes: lenient moves on after a wrong key (8.4a), strict waits for the
 * right one (8.4c); deleting works the same in both (8.4b, owner 8.4c). A
 * run can have a time limit (12.2a): the page's clock says when it's up;
 * its text can grow as it's typed (12.2b). Every event that changes the run
 * is logged, so the log replays to the same run (owner, 8.7a): a run whose
 * text grew replays from its whole text.
 */

import type {
	CharState,
	DeletionKeystroke,
	EngineEvent,
	Keystroke,
	PreparedText,
	RunOptions,
	RunState,
} from '@/types/typingTypes';
import { matches } from '@/utils/typing/match';
import {
	isSeparator,
	prepareText,
	splitGraphemes,
} from '@/utils/typing/prepareText';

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
		progress: [],
		startedAt: null,
		endedAt: null,
	};
}

/**
 * Adds text at the end of a run (plan 12.2b): a timed drill's random test is
 * made a little at a time, so it never runs out. The text is prepared with
 * the run's own typography, as the rest was, and follows it after a space;
 * it's one line (a line break in it is a space). Nothing already there
 * moves: every character keeps its index and its state, the log and the
 * cursor stay. A finished run takes no more, and a text with nothing to type
 * adds nothing: the same run comes back.
 *
 * @param state - The run.
 * @param text - What to add, e.g. `'fd sa'`.
 * @returns The run, its text longer: a new object, the one given unchanged.
 */
export function extendRun(state: RunState, text: string): RunState {
	if (state.status === 'finished') return state;
	const more = prepareText(
		[{ text, breakAfter: 'end' }],
		state.options.typography
	);
	if (more.graphemes.length === 0) return state;

	const { graphemes, breaks, words } = state.prepared;
	// a space keeps the last word and the new first one apart (none before
	// an empty text)
	const joint = graphemes.length > 0 ? [' '] : [];
	const offset = graphemes.length + joint.length;
	const added = [...joint, ...more.graphemes];
	const prepared: PreparedText = {
		graphemes: [...graphemes, ...added],
		// one line has no breaks: the run's own stay where they are
		breaks,
		words: [
			...words,
			...more.words.map(({ start, end }) => ({
				start: start + offset,
				end: end + offset,
			})),
		],
	};
	return {
		...state,
		prepared,
		states: [...state.states, ...added.map((): CharState => 'pending')],
	};
}

/**
 * Whether the character at a position was ever typed wrong, read from the
 * log (owner, 8.4b: one source of truth; about 24 µs for a 5,000-key run).
 *
 * @param keystrokes - The run's log.
 * @param index - The character's position.
 * @returns `true` if a key typed there didn't count.
 */
function wasMistyped(keystrokes: readonly Keystroke[], index: number): boolean {
	return keystrokes.some(
		(key) => key.type === 'insert' && key.index === index && !key.correct
	);
}

/**
 * Types text at the cursor: each grapheme in turn is marked correct (or
 * corrected, if it was typed wrong before) or incorrect (`matches`) and
 * logged. The cursor moves on after a right key, and after a wrong one in
 * lenient mode; strict mode waits on a wrong one for the right key (plan
 * 8.4c), so its cursor passes the last character only once it's right. The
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
		if (correct) {
			// right now, but wrong before it was deleted: corrected
			states[index] = wasMistyped(keystrokes, index) ? 'corrected' : 'correct';
		} else {
			states[index] = 'incorrect';
		}
		keystrokes.push({ type: 'insert', t, index, expected, typed, correct });
		if (correct || state.options.errorMode === 'lenient') index += 1;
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
 * Deletes back to a position: the cursor goes there, and every character
 * from there to where it was is pending again, with strict mode's waiting
 * mistake under the cursor (that's the key a deletion undoes, even at the
 * start; owner, 8.4c: deleting works as in lenient). The deletion is logged
 * with the cursor before and after (owner, 8.7a), and the run keeps its
 * start time.
 *
 * @param state - The run, not finished.
 * @param to - Where to delete back to; below 0 means the start.
 * @param type - The deletion's kind, for the log.
 * @param t - When, in milliseconds.
 * @returns The run afterwards, or the same run when there's nothing to
 *   delete (nothing logged then: the run didn't change).
 */
function deleteBackTo(
	state: RunState,
	to: number,
	type: DeletionKeystroke['type'],
	t: number
): RunState {
	const target = Math.max(to, 0);
	// only strict mode leaves a mark under the cursor: lenient has moved on
	const waiting = state.states[state.index] === 'incorrect';
	if (target >= state.index && !waiting) return state;

	const states = [...state.states];
	states.fill('pending', target, waiting ? state.index + 1 : state.index);
	const deletion: DeletionKeystroke = {
		type,
		t,
		from: state.index,
		to: target,
	};
	return {
		...state,
		index: target,
		states,
		keystrokes: [...state.keystrokes, deletion],
	};
}

/**
 * Where Alt+Backspace deletes back to (owner, 8.4b: the standard, as text
 * fields do): past the spaces and breaks just before the cursor, then to the
 * start of the word before them. "hello wor|" → "hello |"; "hello |" → "|";
 * a break counts as a space (as Firefox and Safari do; Chrome stops at it).
 *
 * @param graphemes - The run's text.
 * @param index - The cursor.
 * @returns The position of the word's first character.
 */
function wordStart(graphemes: readonly string[], index: number): number {
	let start = index;
	while (start > 0 && isSeparator(graphemes[start - 1])) start -= 1;
	while (start > 0 && !isSeparator(graphemes[start - 1])) start -= 1;
	return start;
}

/** Milliseconds in a second, for the per-second progress. */
const MS_PER_SECOND = 1000;

/**
 * Notes the progress of every full second that went by before an event
 * (owner, 8.5): how many characters stood right then, which is how they
 * stand now, the event not yet applied. The engine has no timer: seconds are
 * noted when the next event arrives, so a pause repeats the count. A second
 * has gone by once the event comes after its mark, so a key exactly on the
 * mark counts in the second it ends.
 *
 * @param state - The run, before the event.
 * @param t - The event's time, in milliseconds.
 * @returns The run with its progress noted, or the same run when no new
 *   second has gone by (or it hasn't started).
 */
function noteProgress(state: RunState, t: number): RunState {
	if (state.startedAt === null) return state;
	const secondsGone = Math.ceil((t - state.startedAt) / MS_PER_SECOND) - 1;
	if (secondsGone <= state.progress.length) return state;

	const right = state.states.filter(
		(charState) => charState === 'correct' || charState === 'corrected'
	).length;
	const progress = [...state.progress];
	while (progress.length < secondsGone) progress.push(right);
	return { ...state, progress };
}

/**
 * When a timed run's time is up: its first key's time plus its limit (plan
 * 12.2a). The clock starts at the first key, as the run does.
 *
 * @param state - The run.
 * @returns The mark, in milliseconds; `null` for a run with no limit, or
 *   one not started yet.
 */
function timeLimitMark(state: RunState): number | null {
	const { timeLimitMs } = state.options;
	if (timeLimitMs === undefined || state.startedAt === null) return null;
	return state.startedAt + timeLimitMs;
}

/**
 * Finishes a timed run at its mark (plan 12.2a): whenever the page's clock
 * said so, the run lasts exactly its limit, and the seconds are noted up to
 * the mark. The end is logged (owner, 8.7a: the log replays to the same run).
 * Characters stand as they are: the one under the cursor, and the rest,
 * pending; strict mode's waiting mistake, incorrect.
 *
 * @param state - The run, running.
 * @param mark - When its time was up (`timeLimitMark`).
 * @returns The run, finished.
 */
function finishAtMark(state: RunState, mark: number): RunState {
	const noted = noteProgress(state, mark);
	return {
		...noted,
		status: 'finished',
		keystrokes: [...noted.keystrokes, { type: 'timeUp', t: mark }],
		endedAt: mark,
	};
}

/**
 * Applies one event to a run. A finished run, and a text with nothing to
 * type, take no more events: the same run comes back. **A timed run** (plan
 * 12.2a) finishes at its mark on the first event at or after it, the page's
 * time-up or a key; that key is dropped (its time was up). A time-up before
 * the mark, or for a run with no limit, changes nothing.
 *
 * @param state - The run.
 * @param event - What the input sent, or the page's clock, with its time.
 * @returns The run afterwards: a new object, the one given unchanged.
 */
export function applyEvent(state: RunState, event: EngineEvent): RunState {
	if (state.status === 'finished' || state.prepared.graphemes.length === 0) {
		return state;
	}
	const mark = timeLimitMark(state);
	if (mark !== null && event.t >= mark) return finishAtMark(state, mark);
	if (event.type === 'timeUp') return state;
	// the seconds that went by before this event, as things stood
	const noted = noteProgress(state, event.t);
	switch (event.type) {
		case 'insert':
			return insert(noted, event.text, event.t);
		case 'deleteBackward':
			return deleteBackTo(noted, noted.index - 1, event.type, event.t);
		case 'deleteWordBackward':
			return deleteBackTo(
				noted,
				wordStart(noted.prepared.graphemes, noted.index),
				event.type,
				event.t
			);
	}
}
