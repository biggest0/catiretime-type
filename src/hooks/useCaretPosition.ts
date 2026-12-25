import {
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';

/** Where to draw the caret, in px from the container's top left corner. */
export interface CaretPosition {
	left: number;
	top: number;
	/** The character's width, for a block or underline caret (plan 10d). */
	width: number;
	/** The character's height, for the caret's. */
	height: number;
	/**
	 * Which line it's on, from 0: its character's middle in line heights
	 * (exact in all three browsers, plan 9.3b), so every line must be as tall.
	 * 0 when the container has no line height in pixels (jsdom).
	 */
	line: number;
}

/**
 * The line a box is on: its middle divided by the line height. A character's
 * box is shorter than its line and centred in it (Firefox's 24 px, the
 * others' 28 px in a 39 px line, measured in plan 9.3b), so its middle is the
 * line's.
 *
 * @param top - The box's top, from the container's.
 * @param height - The box's height.
 * @param lineHeight - The container's line height in px (`NaN` if unknown).
 * @returns The line, from 0.
 */
function lineOf(top: number, height: number, lineHeight: number): number {
	if (!(lineHeight > 0)) return 0;
	return Math.floor((top + height / 2) / lineHeight);
}

/**
 * Measures where the caret goes: at the left edge of the character to type,
 * or after the last one once the text is typed.
 *
 * @param container - The element holding the characters.
 * @param index - The caret's index (the run's cursor).
 * @returns Its position, or `null` when there's no character to measure.
 */
function measureCaret(
	container: HTMLElement,
	index: number
): CaretPosition | null {
	const origin = container.getBoundingClientRect();
	// computed in px by all three browsers (39px for 24 px at 1.625)
	const lineHeight = parseFloat(getComputedStyle(container).lineHeight);
	const next = container.querySelector(`[data-index="${index}"]`);
	if (next) {
		const box = next.getBoundingClientRect();
		const top = box.top - origin.top;
		return {
			left: box.left - origin.left,
			top,
			width: box.width,
			height: box.height,
			line: lineOf(top, box.height, lineHeight),
		};
	}
	// the text is typed: after its last character
	const last = container.querySelector(`[data-index="${index - 1}"]`);
	if (last) {
		const box = last.getBoundingClientRect();
		const top = box.top - origin.top;
		return {
			left: box.right - origin.left,
			top,
			// as wide as the last character (a finished run draws no caret)
			width: box.width,
			height: box.height,
			line: lineOf(top, box.height, lineHeight),
		};
	}
	return null;
}

/**
 * Whether two positions are the same place.
 *
 * @param a - One position.
 * @param b - The other.
 * @returns `true` when equal, or both `null`.
 */
function samePosition(a: CaretPosition | null, b: CaretPosition | null) {
	if (a === null || b === null) return a === b;
	return (
		a.left === b.left &&
		a.top === b.top &&
		a.width === b.width &&
		a.height === b.height &&
		a.line === b.line
	);
}

/**
 * Where to draw the typing caret (plan 9.2c), measured on the page. Each
 * character must carry `data-index` (its index in the text), inside the
 * container, which holds the caret too (`position: relative`); positions are
 * from the container's corner, so they stay right when the text is moved.
 *
 * It measures after every render, before the paint (the index, the text and
 * the font settings all arrive by render: at most 0.1 ms on 10,000
 * characters, measured), when the container resizes (the lines wrap again
 * without a render), and when fonts finish loading: `document.fonts.ready`
 * at mount and after each `loading` event (WebKit fires no `loadingdone`,
 * measured). The state changes only when the caret moves.
 *
 * @param containerRef - The element holding the characters and the caret.
 * @param index - The caret's index: the run's cursor.
 * @returns The caret's position, or `null` when there's nothing to measure.
 */
export function useCaretPosition(
	containerRef: RefObject<HTMLElement | null>,
	index: number
): CaretPosition | null {
	const [position, setPosition] = useState<CaretPosition | null>(null);
	// read by the measures that come without a render (a resize, a font)
	const indexRef = useRef(index);
	const shownRef = useRef<CaretPosition | null>(null);

	const measure = useCallback(() => {
		const container = containerRef.current;
		const next = container ? measureCaret(container, indexRef.current) : null;
		if (samePosition(shownRef.current, next)) return;
		shownRef.current = next;
		setPosition(next);
	}, [containerRef]);

	// after every render: the index, the text or a setting may have moved it
	useLayoutEffect(() => {
		indexRef.current = index;
		measure();
	});

	// what moves the text without a render: a resize, a font arriving
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		let watching = true;

		const observer = new ResizeObserver(measure);
		observer.observe(container);

		/** Measures once the fonts being loaded are in. */
		const afterFonts = () => {
			void document.fonts.ready.then(() => {
				if (watching) measure();
			});
		};
		afterFonts();
		document.fonts.addEventListener('loading', afterFonts);

		return () => {
			watching = false;
			observer.disconnect();
			document.fonts.removeEventListener('loading', afterFonts);
		};
	}, [containerRef, measure]);

	return position;
}
