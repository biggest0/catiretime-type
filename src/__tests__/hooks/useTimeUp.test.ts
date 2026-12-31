import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTimeUp } from '@/hooks/useTimeUp';
import type { EngineEvent, RunOptions, RunState } from '@/types/typingTypes';

/** What the hook reads from a run. */
type TimedRun = Pick<RunState, 'status' | 'startedAt' | 'options'>;

const OPTIONS: RunOptions = {
	errorMode: 'lenient',
	typography: 'exact',
	lineBreaks: 'enter',
};

/**
 * A run whose first key was now (the fake clock's `performance.now()`).
 *
 * @param timeLimitMs - Its time limit, or none.
 * @returns The run's fields the hook reads.
 */
const runningNow = (timeLimitMs?: number): TimedRun => ({
	status: 'running',
	startedAt: performance.now(),
	options: timeLimitMs === undefined ? OPTIONS : { ...OPTIONS, timeLimitMs },
});

/**
 * Renders the hook for a run, its events kept.
 *
 * @param run - The run to start with.
 * @returns `renderHook`'s result and the events sent.
 */
function renderTimeUp(run: TimedRun) {
	const sent: EngineEvent[] = [];
	const hook = renderHook(
		({ run }: { run: TimedRun }) => useTimeUp(run, (event) => sent.push(event)),
		{ initialProps: { run } }
	);
	return { ...hook, sent };
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('useTimeUp (plan 12.5g)', () => {
	it("sends the time-up once, at the run's mark: its first key plus its limit", async () => {
		const run = runningNow(1000);
		const { sent } = renderTimeUp(run);

		await act(() => vi.advanceTimersByTimeAsync(999));
		expect(sent).toEqual([]);

		await act(() => vi.advanceTimersByTimeAsync(1));
		expect(sent).toHaveLength(1);
		expect(sent[0].type).toBe('timeUp');
		// never before the mark: the engine ignores a time-up before it
		expect(sent[0].t).toBeGreaterThanOrEqual(run.startedAt! + 1000);

		await act(() => vi.advanceTimersByTimeAsync(5000));
		expect(sent).toHaveLength(1);
	});

	it('sends nothing for a run with no limit, or before the first key', async () => {
		const untimed = renderTimeUp(runningNow());
		const idle = renderTimeUp({
			status: 'idle',
			startedAt: null,
			options: { ...OPTIONS, timeLimitMs: 1000 },
		});

		await act(() => vi.advanceTimersByTimeAsync(5000));

		expect(untimed.sent).toEqual([]);
		expect(idle.sent).toEqual([]);
	});

	it('stops waiting once the run is finished, or the page is gone', async () => {
		const finished = renderTimeUp(runningNow(1000));
		finished.rerender({
			run: { ...runningNow(1000), status: 'finished' },
		});
		const gone = renderTimeUp(runningNow(1000));
		gone.unmount();

		await act(() => vi.advanceTimersByTimeAsync(5000));

		expect(finished.sent).toEqual([]);
		expect(gone.sent).toEqual([]);
	});

	it('sends it at once for a run already past its mark (a tab that slept)', async () => {
		const { sent } = renderTimeUp({
			...runningNow(1000),
			startedAt: performance.now() - 5000,
		});

		await act(() => vi.advanceTimersByTimeAsync(0));

		expect(sent).toHaveLength(1);
	});
});
