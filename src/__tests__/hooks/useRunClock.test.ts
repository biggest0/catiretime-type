import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRunClock } from '@/hooks/useRunClock';
import type { RunState } from '@/types/typingTypes';

/** What the clock reads from a run. */
type ClockRun = Pick<RunState, 'status' | 'startedAt' | 'endedAt'>;

const IDLE: ClockRun = { status: 'idle', startedAt: null, endedAt: null };

/**
 * A run that started now (the fake clock's `performance.now()`).
 *
 * @param offsetMs - How far from now its first key was.
 * @returns The run's clock fields.
 */
function runningSinceNow(offsetMs = 0): ClockRun {
	return {
		status: 'running',
		startedAt: performance.now() + offsetMs,
		endedAt: null,
	};
}

/**
 * Renders the hook, counting its renders.
 *
 * @param run - The run to start with.
 * @returns `renderHook`'s result and a render counter.
 */
function renderClock(run: ClockRun) {
	const renders = { count: 0 };
	const hook = renderHook(
		({ run }: { run: ClockRun }) => {
			renders.count += 1;
			return useRunClock(run);
		},
		{ initialProps: { run } }
	);
	return { ...hook, renders };
}

/** How often the fake timers run a frame, in ms. */
const FRAME_MS = 16;

/**
 * Lets fake time pass one frame at a time, React drawing after each, as in
 * a browser (one `act` for all of it would draw once, at the end).
 *
 * @param ms - How long.
 */
function wait(ms: number) {
	for (let passed = 0; passed < ms; passed += FRAME_MS) {
		act(() => vi.advanceTimersByTime(Math.min(FRAME_MS, ms - passed)));
	}
}

describe('useRunClock', () => {
	beforeEach(() => {
		// frames and performance.now() too
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('shows 0 before the first key, with no loop', () => {
		const { result } = renderClock(IDLE);

		wait(1000);

		expect(result.current).toBe(0);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('shows the time since the first key in quarter-second steps', () => {
		const { result } = renderClock(runningSinceNow());
		expect(result.current).toBe(0);

		// frames come every 16 ms: the first past 250 is at 256
		wait(260);
		expect(result.current).toBe(250);

		wait(260);
		expect(result.current).toBe(500);

		wait(1500);
		expect(result.current).toBe(2000);
	});

	it('draws once a step, not once a frame', () => {
		const { renders } = renderClock(runningSinceNow());

		wait(1010);

		// the first render, then 250, 500, 750 and 1000
		expect(renders.count).toBe(5);
	});

	it('shows the right time from the first frame when it starts mid-run', () => {
		// a timer turned on during a run (display settings apply live, Phase 10)
		const { result } = renderClock(runningSinceNow(-1100));

		wait(FRAME_MS);

		expect(result.current).toBe(1000);
	});

	it('never shows a time before the first key', () => {
		// a key's time is rounded, so it can be a moment after the next frame
		const { result } = renderClock(runningSinceNow(20));

		wait(17);

		expect(result.current).toBe(0);
	});

	it("shows a finished run's exact time and stops", () => {
		const start = runningSinceNow();
		const { result, rerender, renders } = renderClock(start);
		wait(1300);

		rerender({ run: { ...start, status: 'finished', endedAt: 1234 } });
		const rendersAtFinish = renders.count;
		wait(1000);

		expect(result.current).toBe(1234 - (start.startedAt ?? 0));
		expect(vi.getTimerCount()).toBe(0);
		expect(renders.count).toBe(rendersAtFinish);
	});

	it("shows 0 for a new run, never the last run's time", () => {
		const { result, rerender } = renderClock(runningSinceNow());
		wait(1010);
		expect(result.current).toBe(1000);

		rerender({ run: IDLE });
		expect(result.current).toBe(0);

		rerender({ run: runningSinceNow() });
		expect(result.current).toBe(0);
	});

	it('stops when the component is removed', () => {
		const { unmount } = renderClock(runningSinceNow());

		unmount();

		expect(vi.getTimerCount()).toBe(0);
	});
});
