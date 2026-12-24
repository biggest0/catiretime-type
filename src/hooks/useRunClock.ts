import { useEffect, useState } from 'react';

import type { RunState } from '@/types/typingTypes';

/** How often the shown time moves: 4 times a second (plan 9.2). */
const STEP_MS = 250;

/** The time shown for a running run, and which run it belongs to. */
interface ShownTime {
	startedAt: number;
	elapsedMs: number;
}

/**
 * The time to show beside a typing run (plan 9.2b): **for the screen only**.
 * Results come from the keys' own times (BP §19.2), never from this clock.
 *
 * While the run is running, a frame loop (`requestAnimationFrame`) reads
 * `performance.now()`, the keys' clock (plan 9.1), and changes the state
 * only when the time reaches the next quarter second: the page is drawn 4
 * times a second, not at every frame. Frames, not `setInterval`: each step
 * shows within a frame of its time, and a hidden tab runs none (the time
 * catches up when the visitor comes back). The state remembers which run it
 * belongs to, so a new run never shows the last one's time.
 *
 * @param run - The run (its status, first key and finish times).
 * @returns The time in ms: 0 before the first key, the time since it in
 *   250 ms steps while running, the run's exact time once finished.
 */
export function useRunClock({
	status,
	startedAt,
	endedAt,
}: Pick<RunState, 'status' | 'startedAt' | 'endedAt'>): number {
	const [shown, setShown] = useState<ShownTime | null>(null);

	useEffect(() => {
		if (status !== 'running' || startedAt === null) return;
		// a run shows 0 until it reaches its first step
		let lastStep = 0;
		let frame = 0;

		/** Moves the shown time on when it reaches the next step. */
		const onFrame = () => {
			// never before the first key: its time is rounded, so the next
			// frame can come a moment before it
			const elapsed = Math.max(0, performance.now() - startedAt);
			const step = Math.floor(elapsed / STEP_MS) * STEP_MS;
			if (step !== lastStep) {
				lastStep = step;
				setShown({ startedAt, elapsedMs: step });
			}
			frame = requestAnimationFrame(onFrame);
		};

		frame = requestAnimationFrame(onFrame);
		return () => cancelAnimationFrame(frame);
	}, [status, startedAt]);

	if (startedAt === null) return 0;
	if (status === 'finished' && endedAt !== null) return endedAt - startedAt;
	return shown?.startedAt === startedAt ? shown.elapsedMs : 0;
}
