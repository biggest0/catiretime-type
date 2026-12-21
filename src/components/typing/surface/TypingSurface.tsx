import { Fragment, useMemo } from 'react';

import {
	CHAR_CLASSES,
	surfaceItems,
} from '@/components/typing/surface/surfaceText';
import TypingWord from '@/components/typing/surface/TypingWord';
import type { RunState } from '@/types/typingTypes';

/** The mark drawn where Enter is typed. */
const BREAK_MARK = '\u21b5';

interface TypingSurfaceProps {
	/** The run to draw: its text, its characters' states, its settings. */
	run: RunState;
}

/**
 * The text being typed (plan 9.3a): each word in a `TypingWord`, then the
 * space or break after it, every character a `<span data-index>` coloured
 * by its state. A break where Enter is typed shows a return mark
 * (`BREAK_MARK`) and starts a new line; a paragraph break also leaves a
 * gap. `white-space: pre-wrap` keeps the spaces as they are (a no-break
 * space holds French `mot :` together).
 *
 * Hidden from screen readers: the typing field speaks for it (plan 9.3).
 *
 * @param props - The run.
 * @returns The text.
 */
export default function TypingSurface({ run }: TypingSurfaceProps) {
	const { prepared, states, options } = run;
	// the words and what's between them change only with the text
	const items = useMemo(() => surfaceItems(prepared), [prepared]);

	return (
		<div
			aria-hidden="true"
			className="font-typing text-2xl leading-relaxed whitespace-pre-wrap"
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
						{item.breakKind === 'paragraph' ? (
							<span className="block h-3" />
						) : (
							<br />
						)}
					</Fragment>
				);
			})}
		</div>
	);
}
