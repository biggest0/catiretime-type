import { useEffect } from 'react';

import type { EngineEvent, RunState } from '@/types/typingTypes';

/**
 * Ends a timed run when its time is up (plan 12.5g; the engine's time limit,
 * 12.2a): once its first key is typed, a timer for its mark (that key's
 * time plus the limit), which sends the engine a time-up. The engine reads
 * no clock, so the page's clock does this.
 *
 * The event's time is the mark at least: a timer can fire a moment early
 * by the page's clock, and a hidden tab's fires late (browsers slow its
 * timers), and the engine ends the run at the mark either way. A key typed
 * after the mark, before the timer, ends it at the mark too (the engine).
 * Nothing waits for a run with no limit, before its first key, or once it's
 * finished; a new run or the page leaving stops the wait.
 *
 * @param run - The run: its status, first key's time and settings.
 * @param onEvent - Where the time-up goes (`useTypingSession`'s `onEvent`).
 */
export function useTimeUp(
	run: Pick<RunState, 'status' | 'startedAt' | 'options'>,
	onEvent: (event: EngineEvent) => void
): void {
	const { status, startedAt } = run;
	const limit = run.options.timeLimitMs;

	useEffect(() => {
		if (status !== 'running' || startedAt === null || limit === undefined) {
			return;
		}
		const mark = startedAt + limit;
		const timer = setTimeout(
			() => {
				onEvent({
					type: 'timeUp',
					t: Math.max(mark, Math.round(performance.now())),
				});
			},
			Math.max(0, mark - performance.now())
		);
		return () => clearTimeout(timer);
	}, [status, startedAt, limit, onEvent]);
}
