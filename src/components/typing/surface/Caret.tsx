import type { CaretPosition } from '@/hooks/useCaretPosition';

interface CaretProps {
	/** Where to stand, from `useCaretPosition`; `null` draws nothing. */
	position: CaretPosition | null;
}

/**
 * The typing caret (plan 9.3b): a 2 px line in the link amber, before the
 * character to type, as tall as it. Placed with `transform` inside the
 * moving text, so it moves with it, and slides from character to character
 * in 100 ms, as the text does from line to line (owner, 9.3b), except under
 * reduced motion. In forced colours a background colour is replaced, so it
 * takes the system's text colour.
 *
 * @param props - Its position.
 * @returns The caret, or nothing.
 */
export default function Caret({ position }: CaretProps) {
	if (!position) return null;

	return (
		<span
			className="pointer-events-none absolute top-0 left-0 w-0.5 bg-typing-caret transition-transform duration-100 ease-out motion-reduce:transition-none forced-colors:bg-[CanvasText]"
			style={{
				height: position.height,
				transform: `translate(${position.left}px, ${position.top}px)`,
			}}
		/>
	);
}
