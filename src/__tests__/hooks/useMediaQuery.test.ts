import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useMediaQuery } from '@/hooks/useMediaQuery';

/**
 * A fake `matchMedia` whose answer a test changes, telling the listeners
 * of that query, as a browser does when the window crosses the width.
 *
 * @param matches - Whether the query matches at first.
 * @returns A function that sets the answer and tells the listeners.
 */
function fakeMedia(matches: boolean) {
	const listeners = new Set<() => void>();
	let now = matches;
	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query: string) =>
			({
				get matches() {
					return now;
				},
				media: query,
				addEventListener: (_: string, listener: () => void) =>
					listeners.add(listener),
				removeEventListener: (_: string, listener: () => void) =>
					listeners.delete(listener),
			}) as unknown as MediaQueryList
	);
	return (next: boolean) => {
		now = next;
		for (const listener of listeners) listener();
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('useMediaQuery (12.13a)', () => {
	it('says whether the query matches', () => {
		fakeMedia(true);

		const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'));

		expect(result.current).toBe(true);
	});

	it('follows the window crossing the width', () => {
		const set = fakeMedia(false);
		const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
		expect(result.current).toBe(false);

		act(() => set(true));

		expect(result.current).toBe(true);
	});
});
