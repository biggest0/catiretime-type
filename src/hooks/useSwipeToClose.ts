import { useRef, useState, type TouchEvent } from 'react';

/** A swipe must travel further left than this (px) to close the panel. */
const MIN_SWIPE_DISTANCE = 100;

/**
 * Touches that start this close (px) to the screen's right edge are left
 * alone: browsers swipe from that strip themselves (Safari's Forward,
 * Android's Back, which takes either edge). The left edge needs none: a
 * swipe from it goes right, which never closes the panel.
 */
const RIGHT_EDGE_ZONE = 20;

/**
 * Swipe left to close a panel that slides in from the left (the menu, since
 * Type 12.5j-1). While a finger drags left, `dragOffset` says how far, so
 * the panel can follow it; on release, a swipe of more than 100px calls
 * `onClose`; anything shorter, or a touch the browser cancels, lets the
 * panel spring back.
 *
 * @param onClose - Called when a swipe goes far enough.
 * @returns `isDragging`, `dragOffset` (px, never positive: left of where
 *   the finger landed) and `touchHandlers`, to spread on the panel element.
 */
export function useSwipeToClose(onClose: () => void) {
	const [isDragging, setIsDragging] = useState(false);
	const [dragOffset, setDragOffset] = useState(0);
	// Where the current swipe started, or null when there's none. A ref, not
	// state: nothing renders it, and the handlers must see it at once.
	const startX = useRef<number | null>(null);

	/** @param event - The touch that may start a swipe. */
	const onTouchStart = (event: TouchEvent) => {
		const x = event.targetTouches[0].clientX;
		if (window.innerWidth - x < RIGHT_EDGE_ZONE) return;

		startX.current = x;
		setIsDragging(true);
	};

	/** @param event - The finger's new position. */
	const onTouchMove = (event: TouchEvent) => {
		if (startX.current === null) return;

		// Follow the finger to the left only
		const offset = event.targetTouches[0].clientX - startX.current;
		setDragOffset(Math.min(offset, 0));
	};

	/** @param event - The finger leaving the screen. */
	const onTouchEnd = (event: TouchEvent) => {
		if (startX.current === null) return;

		// how far left the finger went
		const distance = startX.current - event.changedTouches[0].clientX;
		startX.current = null;
		setIsDragging(false);
		setDragOffset(0);
		if (distance > MIN_SWIPE_DISTANCE) onClose();
	};

	/**
	 * The browser took the touch over (a system gesture, a second finger):
	 * no `touchend` will follow. Let the panel spring back, and don't close:
	 * the visitor didn't finish the swipe.
	 */
	const onTouchCancel = () => {
		startX.current = null;
		setIsDragging(false);
		setDragOffset(0);
	};

	return {
		isDragging,
		dragOffset,
		touchHandlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel },
	};
}
