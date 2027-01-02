import { useLayoutEffect, useState } from 'react';

import { roomLeft } from '@/utils/layout/rowRoom';

/**
 * Whether a kind's choices go in the typing toolbar's row (12.13a; owner,
 * "Row where it fits"): yes while their closed box fits in the room the
 * row's other items leave (`roomLeft`), else on the line under it. Measured
 * after every render, before the page is drawn (a layout effect: no frame
 * in the wrong place), and again whenever the row, one of its items or the
 * choices change size (a window resized, a font come, another language).
 *
 * Give it the elements, not refs: kept as state by callback refs
 * (`ref={setRow}`), so the row drawn a moment later (the header's bar, a
 * portal) or the choices moved to their other place draws again and is
 * measured, as `PageBarProvider` keeps the bar. An object ref changes
 * nothing when it's set: the first test of the line below found the row
 * never measured.
 *
 * Nothing is decided while the choices are open (one has `aria-expanded`
 * true: moving them would close them), not shown (0 px: the phone's search
 * taking the row, which hides them there), or from the box they just left.
 *
 * @param row - The toolbar's row, or `null` before it's drawn.
 * @param choices - The choices' box, in the row or on the line below, or
 *   `null` for a kind with none.
 * @returns Whether they go in the row; `true` until measured.
 */
export function useChoicesPlace(
	row: HTMLElement | null,
	choices: HTMLElement | null
): boolean {
	const [inRow, setInRow] = useState(true);

	// after every render (the choices may have moved, the kind changed), and
	// when something in the row changes size
	useLayoutEffect(() => {
		if (!row || !choices) return;

		/** Measures the room, and puts the choices where they fit. */
		const place = () => {
			// the box left behind as they moved, until its ref says which is new:
			// measured against the row holding the new one, it sent them back
			// (a loop, found by the first test of a move)
			if (!choices.isConnected) return;
			const { width } = choices.getBoundingClientRect();
			if (width === 0 || choices.querySelector('[aria-expanded="true"]')) {
				return;
			}
			setInRow(width <= roomLeft(row, choices));
		};

		place();
		// the row's items watched again after each render: they can be new
		// elements (the search's, the choices')
		const observer = new ResizeObserver(place);
		observer.observe(row);
		for (const child of row.children) observer.observe(child);
		observer.observe(choices);
		return () => observer.disconnect();
	});

	return inRow;
}
