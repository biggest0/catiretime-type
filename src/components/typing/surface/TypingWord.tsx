import { memo } from 'react';

import {
	CHAR_CLASSES,
	sameWordStates,
} from '@/components/typing/surface/surfaceText';
import type { CharState } from '@/types/typingTypes';

interface TypingWordProps {
	/** The whole text's characters. */
	graphemes: readonly string[];
	/** The whole text's states, one per character. */
	states: readonly CharState[];
	/** The word's first character. */
	start: number;
	/** Just past its last character. */
	end: number;
}

/**
 * One word of the typed text (plan 9.3a): its characters, each a `<span>`
 * with its index (`data-index`, which `useCaretPosition` finds) and its
 * state's colour, kept on one line (lines wrap only between words).
 *
 * @param props - The text's characters and states, and the word's span.
 * @returns The word.
 */
function TypingWord({ graphemes, states, start, end }: TypingWordProps) {
	const characters = [];
	for (let index = start; index < end; index += 1) {
		characters.push(
			<span
				key={index}
				data-index={index}
				className={CHAR_CLASSES[states[index]]}
			>
				{graphemes[index]}
			</span>
		);
	}
	return <span className="whitespace-nowrap">{characters}</span>;
}

/**
 * Drawn again only when one of its own characters changed state: each key
 * changes one word, and a long text has thousands (plan 9.3a, 9.5).
 *
 * @param before - The props it was drawn with.
 * @param after - The new props.
 * @returns `true` to skip drawing it again.
 */
function sameWord(before: TypingWordProps, after: TypingWordProps): boolean {
	return (
		before.graphemes === after.graphemes &&
		before.start === after.start &&
		before.end === after.end &&
		sameWordStates(before.states, after.states, before.start, before.end)
	);
}

export default memo(TypingWord, sameWord);
