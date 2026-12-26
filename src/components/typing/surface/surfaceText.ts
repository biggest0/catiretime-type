/**
 * What the typing surface draws, worked out from the prepared text (plan
 * 9.3a): pure, so each rule is a unit test. The components are
 * `TypingSurface` and `TypingWord`.
 */

import type { FontSize, VisibleLines } from '@/types/localStorageTypes';
import type { BreakKind, CharState, PreparedText } from '@/types/typingTypes';

/**
 * The text window's height for each line count (plan 10f), in the text's
 * lines (`lh`). The article's stand-in uses it too (`TextStatus`, 11d), so
 * it's as tall as the text it makes way for.
 */
export const WINDOW_HEIGHT: Record<VisibleLines, string> = {
	3: 'h-[3lh]',
	5: 'h-[5lh]',
};

/** Each text size (plan 10f): 20 px, 24 and 30 px. */
export const TEXT_SIZE: Record<FontSize, string> = {
	md: 'text-xl',
	lg: 'text-2xl',
	xl: 'text-3xl',
};

/**
 * One thing the surface draws: a word (its characters, from `start` up to,
 * not including, `end`), a space between words, or a break.
 */
export type SurfaceItem =
	| { kind: 'word'; start: number; end: number }
	| { kind: 'space'; index: number }
	| { kind: 'break'; index: number; breakKind: BreakKind };

/**
 * Each character state's classes. A wrong character has a background too,
 * so a wrong space shows. In forced colours (Windows contrast themes) the
 * page's colours are replaced: a character to type takes the system's
 * `GrayText` and a wrong one an underline, so they still stand apart.
 */
export const CHAR_CLASSES: Record<CharState, string> = {
	pending: 'text-typing-pending forced-colors:text-[color:GrayText]',
	correct: 'text-typing-correct',
	incorrect:
		'text-typing-incorrect bg-typing-incorrect-bg forced-colors:underline',
	corrected: 'text-typing-corrected',
};

/**
 * The surface's items, in text order: each word, and each space or break
 * between words.
 *
 * @param prepared - The text, from `prepareText`.
 * @returns The items, e.g. `ab cd` gives a word (0–2), a space (2) and a
 *   word (3–5).
 */
export function surfaceItems(prepared: PreparedText): SurfaceItem[] {
	const breakKinds = new Map(
		prepared.breaks.map(({ index, kind }) => [index, kind])
	);
	const items: SurfaceItem[] = [];
	let nextWord = 0;
	let index = 0;

	while (index < prepared.graphemes.length) {
		const word = prepared.words[nextWord];
		if (word?.start === index) {
			items.push({ kind: 'word', start: word.start, end: word.end });
			index = word.end;
			nextWord += 1;
			continue;
		}
		// not in a word: a space (plain or no-break) or a break
		const breakKind = breakKinds.get(index);
		items.push(
			breakKind ? { kind: 'break', index, breakKind } : { kind: 'space', index }
		);
		index += 1;
	}
	return items;
}

/**
 * Whether a word's characters have the same states in two runs: if so, the
 * word needn't be drawn again (`TypingWord`'s memo).
 *
 * @param before - The states before.
 * @param after - The states after.
 * @param start - The word's first character.
 * @param end - Just past its last character.
 * @returns `true` when none of its characters changed.
 */
export function sameWordStates(
	before: readonly CharState[],
	after: readonly CharState[],
	start: number,
	end: number
): boolean {
	for (let index = start; index < end; index += 1) {
		if (before[index] !== after[index]) return false;
	}
	return true;
}
