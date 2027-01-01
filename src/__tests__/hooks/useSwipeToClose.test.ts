import { act, renderHook } from '@testing-library/react';
import type { TouchEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useSwipeToClose } from '@/hooks/useSwipeToClose';

/**
 * A touch event with the finger at one horizontal position: all the hook
 * reads.
 *
 * @param clientX - The finger's distance from the left edge, in px.
 * @returns The fake event.
 */
function touchAt(clientX: number) {
	return {
		targetTouches: [{ clientX }],
		changedTouches: [{ clientX }],
	} as unknown as TouchEvent;
}

/**
 * Runs one swipe: finger down, moved, lifted.
 *
 * @param result - The hook's current result (from `renderHook`).
 * @param from - Where the finger lands, in px from the left edge.
 * @param to - Where it's lifted.
 */
function swipe(
	result: { current: ReturnType<typeof useSwipeToClose> },
	from: number,
	to: number
) {
	act(() => result.current.touchHandlers.onTouchStart(touchAt(from)));
	act(() => result.current.touchHandlers.onTouchMove(touchAt(to)));
	act(() => result.current.touchHandlers.onTouchEnd(touchAt(to)));
}

describe('useSwipeToClose', () => {
	// the menu slides in from the left since 12.5j-1 (owner: "it should come
	// from left side not right side"), so a swipe to the left closes it
	it('follows the finger, then closes after a swipe left of more than 100px', () => {
		const onClose = vi.fn();
		const { result } = renderHook(() => useSwipeToClose(onClose));

		act(() => result.current.touchHandlers.onTouchStart(touchAt(300)));
		act(() => result.current.touchHandlers.onTouchMove(touchAt(150)));
		expect(result.current.isDragging).toBe(true);
		expect(result.current.dragOffset).toBe(-150);

		act(() => result.current.touchHandlers.onTouchEnd(touchAt(150)));
		expect(onClose).toHaveBeenCalledOnce();
		expect(result.current.isDragging).toBe(false);
		expect(result.current.dragOffset).toBe(0);
	});

	it('springs back without closing after a shorter swipe', () => {
		const onClose = vi.fn();
		const { result } = renderHook(() => useSwipeToClose(onClose));

		swipe(result, 300, 200);

		expect(onClose).not.toHaveBeenCalled();
		expect(result.current.dragOffset).toBe(0);
	});

	it("doesn't follow a drag to the right, or close after one", () => {
		const onClose = vi.fn();
		const { result } = renderHook(() => useSwipeToClose(onClose));

		act(() => result.current.touchHandlers.onTouchStart(touchAt(100)));
		act(() => result.current.touchHandlers.onTouchMove(touchAt(300)));
		expect(result.current.dragOffset).toBe(0);

		act(() => result.current.touchHandlers.onTouchEnd(touchAt(300)));
		expect(onClose).not.toHaveBeenCalled();
	});

	it('ignores a swipe from the right edge, even after an earlier swipe', () => {
		const onClose = vi.fn();
		const { result } = renderHook(() => useSwipeToClose(onClose));
		swipe(result, 300, 150);
		onClose.mockClear();

		// a swipe from the strip the browser swipes from (Safari's Forward,
		// Android's Back), after the menu reopened: K41's case, mirrored
		const edge = window.innerWidth - 10;
		act(() => result.current.touchHandlers.onTouchStart(touchAt(edge)));
		act(() => result.current.touchHandlers.onTouchMove(touchAt(edge - 200)));
		expect(result.current.isDragging).toBe(false);
		expect(result.current.dragOffset).toBe(0);

		act(() => result.current.touchHandlers.onTouchEnd(touchAt(edge - 200)));
		expect(onClose).not.toHaveBeenCalled();
	});

	it('lets go of the panel, without closing, when the system cancels a swipe', () => {
		const onClose = vi.fn();
		const { result } = renderHook(() => useSwipeToClose(onClose));
		act(() => result.current.touchHandlers.onTouchStart(touchAt(350)));
		act(() => result.current.touchHandlers.onTouchMove(touchAt(200)));

		// the browser takes the touch over (a system gesture, a second
		// finger): it sends touchcancel, and no touchend follows
		act(() => result.current.touchHandlers.onTouchCancel());

		expect(result.current.isDragging).toBe(false);
		expect(result.current.dragOffset).toBe(0);
		// far enough to close, had the finger been lifted: a cancel isn't
		// the visitor's decision
		expect(onClose).not.toHaveBeenCalled();
	});
});
