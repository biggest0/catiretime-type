import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useResendWait } from '@/hooks/useResendWait';

/**
 * Lets time pass on the fake clock, running the timers that fall due.
 *
 * @param seconds - How long.
 */
const passSeconds = (seconds: number) =>
	act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
	vi.useRealTimers();
});

describe('useResendWait', () => {
	it('starts without a wait', () => {
		const { result } = renderHook(() => useResendWait());

		expect(result.current).toMatchObject({ secondsLeft: 0, isWaiting: false });
	});

	it('starts with 30 seconds to wait when an email just went out, and counts down', async () => {
		const { result } = renderHook(() => useResendWait(true));
		expect(result.current).toMatchObject({ secondsLeft: 30, isWaiting: true });

		await passSeconds(12);
		expect(result.current.secondsLeft).toBe(18);

		await passSeconds(18);
		expect(result.current).toMatchObject({ secondsLeft: 0, isWaiting: false });
	});

	it('counts time spent with the timers paused (a phone in the background)', async () => {
		const { result } = renderHook(() => useResendWait(true));

		// the clock moves on, but no timer runs
		vi.setSystemTime(Date.now() + 30_000);
		await passSeconds(1);

		expect(result.current.isWaiting).toBe(false);
	});

	it('starts a new 30-second wait from now', async () => {
		const { result } = renderHook(() => useResendWait());

		act(() => result.current.startWait());
		expect(result.current.secondsLeft).toBe(30);

		await passSeconds(30);
		act(() => result.current.startWait());
		expect(result.current).toMatchObject({ secondsLeft: 30, isWaiting: true });
	});

	it('counts a new wait from the moment it starts, after the page sat idle', () => {
		const { result } = renderHook(() => useResendWait());
		// five minutes with no wait running, so nothing looked at the clock
		vi.setSystemTime(Date.now() + 5 * 60_000);

		act(() => result.current.startWait());

		expect(result.current.secondsLeft).toBe(30);
	});

	it('stops looking at the clock once the wait is over', async () => {
		const { result } = renderHook(() => useResendWait(true));
		await passSeconds(30);

		expect(result.current.isWaiting).toBe(false);
		expect(vi.getTimerCount()).toBe(0);
	});
});
