import { useCallback, useMemo, useReducer } from 'react';

import type {
	EngineEvent,
	PreparedText,
	RunOptions,
	RunState,
	TextSegment,
} from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { runMetrics } from '@/utils/typing/metrics';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * How a run's text grows after an event (plan 12.5g: a timed test's,
 * `growTimedDrill`): the run with more text, or the same run. Pure, as the
 * reducer it's called in.
 */
export type GrowRun = (run: RunState) => RunState;

/** One run, and the text it was made from (to see when a new one comes). */
interface Session {
	segments: readonly TextSegment[];
	run: RunState;
	/** The text as it began: what Restart starts from, a grown run's too. */
	start: PreparedText;
	/** How the text grows, for a run that does (a timed test). */
	grow?: GrowRun;
}

/** A new text, or new settings: what starts a session. */
interface SessionStart {
	segments: readonly TextSegment[];
	options: RunOptions;
	grow?: GrowRun;
}

/**
 * What changes a session: an engine event, the same text again (`restart`),
 * or a new text or new settings (`start`).
 */
type SessionAction =
	EngineEvent | { type: 'restart' } | ({ type: 'start' } & SessionStart);

/**
 * A new session: the text prepared with the settings' typography, then a
 * fresh run of it.
 *
 * @param start - The text, the run's settings and how it grows, if it does.
 * @returns The session.
 */
function startSession({ segments, options, grow }: SessionStart): Session {
	const prepared = prepareText(segments, options.typography);
	return { segments, run: createRun(prepared, options), start: prepared, grow };
}

/**
 * The session's reducer: pure, as the engine is (React runs it twice in
 * development to catch one that isn't).
 *
 * @param session - The session now.
 * @param action - What happened.
 * @returns The session afterwards.
 */
function sessionReducer(session: Session, action: SessionAction): Session {
	switch (action.type) {
		case 'start':
			return startSession(action);
		case 'restart':
			// the same text and settings: the prepared text is kept, as it
			// began (a timed test's grown text started again from its start:
			// 12.4c, 5a). Settings that came after the finish then start it
			// again at the next render, before it's shown (the check in the
			// hook)
			return {
				...session,
				run: createRun(session.start, session.run.options),
			};
		default: {
			const moved = applyEvent(session.run, action);
			// more text where the run grows (a timed test near its end, 12.5g)
			const run = session.grow ? session.grow(moved) : moved;
			// nothing changed (Backspace at the start, a key after the finish):
			// the same session, so React doesn't render the page again
			return run === session.run ? session : { ...session, run };
		}
	}
}

/**
 * Whether two sets of settings are the same, field by field: a new object
 * with the same values isn't a change.
 *
 * @param a - One set.
 * @param b - The other.
 * @returns `true` when every field is equal.
 */
function sameOptions(a: RunOptions, b: RunOptions): boolean {
	const keys = Object.keys(a) as (keyof RunOptions)[];
	return (
		keys.length === Object.keys(b).length &&
		keys.every((key) => a[key] === b[key])
	);
}

/**
 * One typing run of a text, in React state (plan 9.2a): the engine's
 * `applyEvent` in a reducer.
 *
 * A new text starts a new run, and so do new settings (plan §3.3), in the
 * same render, so the old run is never shown with them: before the first
 * key, and mid-run, where the text starts again at once (owner, 10c: 1, no
 * question). **Once the run is finished, new settings keep it** (owner,
 * 10c: 2: its results stay) and apply from the next run: after
 * `restart()` the run is no longer finished, so the same check starts it
 * again with them, before the old settings' run is shown. Settings are
 * compared field by field; the text by reference, so keep it stable (a
 * constant, or a query's data), or each render restarts.
 *
 * **A text that grows** (plan 12.5g, a timed test): `grow` is applied to
 * the run after each event, in the reducer, so the window never shows the
 * end; it's taken when the text starts (its lesson and seed go with the
 * text). Restart starts from the text as it began, not the grown one.
 *
 * @param segments - The text, as the backend gives it.
 * @param options - The run's settings.
 * @param grow - How the text grows after each event, for a run that does.
 * @returns `run` (its `status`: idle, running, finished), `metrics` (the
 *   results once finished, else `null`), `onEvent` (applies an engine
 *   event: `useTypingInput`'s `onEvent`) and `restart()` (the same text
 *   again, with the latest settings).
 */
export function useTypingSession(
	segments: readonly TextSegment[],
	options: RunOptions,
	grow?: GrowRun
) {
	const [session, dispatch] = useReducer(
		sessionReducer,
		{ segments, options, grow },
		startSession
	);

	// a new text, or new settings unless the run is finished (its results
	// stay: owner, 10c), start again before anything is shown (React's
	// "adjusting state while rendering"; the next render matches)
	const newSettings = !sameOptions(session.run.options, options);
	if (
		session.segments !== segments ||
		(newSettings && session.run.status !== 'finished')
	) {
		dispatch({ type: 'start', segments, options, grow });
	}

	const { run } = session;
	// only to skip the work on renders that don't change the run
	const metrics = useMemo(() => runMetrics(run), [run]);

	// the same functions at every render (dispatch never changes): an
	// effect waiting on them, the time-up's timer (12.5g), isn't reset at
	// each key

	/** @param event - Typed text, Backspace, a word deleted, the time up. */
	const onEvent = useCallback((event: EngineEvent) => dispatch(event), []);

	/** Starts the same text again (with the latest settings: see above). */
	const restart = useCallback(() => dispatch({ type: 'restart' }), []);

	return { run, metrics, onEvent, restart };
}
