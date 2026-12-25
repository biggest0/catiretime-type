import { Fragment, useMemo, useRef } from 'react';

import Caret from '@/components/typing/surface/Caret';
import {
	CHAR_CLASSES,
	surfaceItems,
} from '@/components/typing/surface/surfaceText';
import TypingWord from '@/components/typing/surface/TypingWord';
import { useCaretPosition } from '@/hooks/useCaretPosition';
import { cn } from '@/lib/utils';
import type {
	FontSize,
	TypingDisplay,
	TypingFont,
	VisibleLines,
} from '@/types/localStorageTypes';
import type { RunState } from '@/types/typingTypes';

/** The mark drawn where Enter is typed. */
const BREAK_MARK = '\u21b5';

/** The window's height for each line count (plan 10f), in the text's lines. */
const WINDOW_HEIGHT: Record<VisibleLines, string> = {
	3: 'h-[3lh]',
	5: 'h-[5lh]',
};

/**
 * Each text size (plan 10f): 20 px, 24 and 30 px.
 */
const TEXT_SIZE: Record<FontSize, string> = {
	md: 'text-xl',
	lg: 'text-2xl',
	xl: 'text-3xl',
};

/**
 * Each typing font's class (plan 10g): the style's own text font, or IBM
 * Plex Mono (owner, 10g: b3). A new font is a line here and its `--font-*`
 * in index.css.
 */
const TYPEFACE: Record<TypingFont, string> = {
	style: 'font-typing',
	'plex-mono': 'font-plex-mono',
};

interface TypingSurfaceProps {
	/** The run to draw: its text, its characters' states, its settings. */
	run: RunState;
	/**
	 * How to draw it: the caret's look and motion (plan 10d), the lines and
	 * size (10f), the font (10g).
	 */
	display: TypingDisplay;
}

/**
 * The text being typed (plans 9.3a, 9.3b): each word in a `TypingWord`, then
 * the space or break after it, every character a `<span data-index>`
 * coloured by its state. A break where Enter is typed shows a return mark
 * (`BREAK_MARK`) and starts a new line; a paragraph break leaves a blank
 * line (owner, 9.3b: every line as tall, so the window moves by whole
 * lines). `white-space: pre-wrap` keeps the spaces as they are (a no-break
 * space holds French `mot :` together).
 *
 * Three lines show at a time (`3lh`), or five (plan 10f), at the chosen
 * size: the text moves up by whole lines so the caret stays on the second
 * (with five too: owner, 10f: 1a, more of the text ahead), sliding (owner, 9.3b), also when the caret
 * jumps (owner, 10d: 2a): the slide keeps a reader's place.
 * The caret is drawn in the `display` settings' look (10d), the text in
 * their font (10g): the style's own, or a monospace.
 *
 * Hidden from screen readers: the typing field speaks for it (plan 9.3).
 *
 * @param props - The run and how to draw it.
 * @returns The text, its window and its caret.
 */
export default function TypingSurface({ run, display }: TypingSurfaceProps) {
	const { prepared, states, options } = run;
	// the words and what's between them change only with the text
	const items = useMemo(() => surfaceItems(prepared), [prepared]);
	const textRef = useRef<HTMLDivElement>(null);
	const caret = useCaretPosition(textRef, run.index);
	// the lines above the caret's that go out of the window, at the top
	const hiddenLines = Math.max(0, (caret?.line ?? 0) - 1);

	return (
		<div
			aria-hidden="true"
			className={cn(
				'overflow-hidden',
				TYPEFACE[display.font],
				WINDOW_HEIGHT[display.visibleLines],
				TEXT_SIZE[display.fontSize],
				// the size and the line height here, so `lh` is the text's line;
				// the line height after the size: a size class sets its own
				// line height, and cn() drops a `leading-*` put before it
				'leading-relaxed'
			)}
		>
			<div
				ref={textRef}
				className="relative whitespace-pre-wrap transition-transform duration-100 ease-out motion-reduce:transition-none"
				style={{ transform: `translateY(${-hiddenLines}lh)` }}
			>
				{items.map((item) => {
					if (item.kind === 'word') {
						return (
							<TypingWord
								key={item.start}
								graphemes={prepared.graphemes}
								states={states}
								start={item.start}
								end={item.end}
							/>
						);
					}
					const { index } = item;
					const classes = CHAR_CLASSES[states[index]];
					if (item.kind === 'space') {
						return (
							<span key={index} data-index={index} className={classes}>
								{prepared.graphemes[index]}
							</span>
						);
					}
					// a break: the mark when Enter is expected, else a space (still
					// a character, so the caret and a wrong key's colour show)
					return (
						<Fragment key={index}>
							<span data-index={index} className={classes}>
								{options.lineBreaks === 'enter' ? BREAK_MARK : ' '}
							</span>
							<br />
							{item.breakKind === 'paragraph' && <br />}
						</Fragment>
					);
				})}
				{run.status !== 'finished' && (
					<Caret
						position={caret}
						caretStyle={display.caretStyle}
						smooth={display.smoothCaret}
					/>
				)}
			</div>
		</div>
	);
}
