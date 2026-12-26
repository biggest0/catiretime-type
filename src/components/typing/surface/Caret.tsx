import type { CaretPosition } from '@/hooks/useCaretPosition';
import { cn } from '@/lib/utils';
import type { CaretStyle } from '@/types/localStorageTypes';

/** An underline caret's thickness, in px: as thick as a line caret. */
const UNDERLINE_PX = 2;

/**
 * Each look's classes (plan 10d). A line and an underline are filled in the
 * link amber, a block is an outline in it, so nothing covers the character
 * (owner, 10d: 1b). In forced colours a background or an outline colour is
 * replaced, so each takes the system's text colour.
 */
const LOOK_CLASSES: Record<CaretStyle, string> = {
	line: 'w-0.5 bg-typing-caret forced-colors:bg-[CanvasText]',
	underline: 'bg-typing-caret forced-colors:bg-[CanvasText]',
	block:
		'outline-2 -outline-offset-1 outline-typing-caret forced-colors:outline-[CanvasText]',
};

interface CaretProps {
	/** Where to stand, from `useCaretPosition`; `null` draws nothing. */
	position: CaretPosition | null;
	/** Its look (the `caretStyle` setting). */
	caretStyle: CaretStyle;
	/** Whether it slides to the next character (the `smoothCaret` setting). */
	smooth: boolean;
}

/**
 * The typing caret (plans 9.3b, 10d), at the character to type: a 2 px line
 * before it, as tall as it (`line`); a 2 px line under it, as wide as it
 * (`underline`); or a box around it (`block`). Placed with `transform`
 * inside the moving text, so it moves with it. When smooth it slides from
 * character to character in 100 ms (owner, 9.3b), except under reduced
 * motion; otherwise it jumps. The text's own slide from line to line isn't
 * the caret's: it stays (owner, 10d: 2a, left to Claude).
 *
 * @param props - Its position, look and motion.
 * @returns The caret, or nothing.
 */
export default function Caret({ position, caretStyle, smooth }: CaretProps) {
	if (!position) return null;
	const { left, top, width, height } = position;

	// the underline sits on the character's bottom edge; the others cover
	// the character's box
	const style =
		caretStyle === 'line'
			? { height, transform: `translate(${left}px, ${top}px)` }
			: caretStyle === 'underline'
				? {
						width,
						height: UNDERLINE_PX,
						transform: `translate(${left}px, ${top + height - UNDERLINE_PX}px)`,
					}
				: { width, height, transform: `translate(${left}px, ${top}px)` };

	return (
		<span
			data-caret={caretStyle}
			className={cn(
				'pointer-events-none absolute top-0 left-0',
				LOOK_CLASSES[caretStyle],
				// a block or underline also changes width between characters
				smooth &&
					'transition-[transform,width] duration-100 ease-out motion-reduce:transition-none'
			)}
			style={style}
		/>
	);
}
