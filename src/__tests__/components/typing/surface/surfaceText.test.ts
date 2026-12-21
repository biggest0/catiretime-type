import { describe, expect, it } from 'vitest';

import {
	CHAR_CLASSES,
	sameWordStates,
	surfaceItems,
} from '@/components/typing/surface/surfaceText';
import type { CharState, TextSegment } from '@/types/typingTypes';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * A text prepared as written (exact typography).
 *
 * @param segments - Its segments' texts and breaks.
 * @returns The prepared text.
 */
function prepared(...segments: TextSegment[]) {
	return prepareText(segments, 'exact');
}

describe('surfaceItems', () => {
	it('gives the words and the spaces between them, in order', () => {
		expect(
			surfaceItems(prepared({ text: 'ab cd', breakAfter: 'end' }))
		).toEqual([
			{ kind: 'word', start: 0, end: 2 },
			{ kind: 'space', index: 2 },
			{ kind: 'word', start: 3, end: 5 },
		]);
	});

	it('gives each break with its kind', () => {
		const text = prepared(
			{ text: 'ab', breakAfter: 'line' },
			{ text: 'c', breakAfter: 'paragraph' },
			{ text: 'd', breakAfter: 'end' }
		);

		expect(surfaceItems(text)).toEqual([
			{ kind: 'word', start: 0, end: 2 },
			{ kind: 'break', index: 2, breakKind: 'line' },
			{ kind: 'word', start: 3, end: 4 },
			{ kind: 'break', index: 4, breakKind: 'paragraph' },
			{ kind: 'word', start: 5, end: 6 },
		]);
	});

	it('keeps a no-break space as a space: French "mot :" is two words', () => {
		expect(
			surfaceItems(prepared({ text: 'mot\u00a0:', breakAfter: 'end' }))
		).toEqual([
			{ kind: 'word', start: 0, end: 3 },
			{ kind: 'space', index: 3 },
			{ kind: 'word', start: 4, end: 5 },
		]);
	});

	it('gives nothing for an empty text', () => {
		expect(surfaceItems(prepared())).toEqual([]);
	});
});

describe('sameWordStates', () => {
	const before: CharState[] = ['correct', 'pending', 'pending', 'pending'];

	it("is true when the word's characters didn't change", () => {
		const after: CharState[] = ['correct', 'pending', 'pending', 'pending'];

		expect(sameWordStates(before, after, 1, 3)).toBe(true);
	});

	it('is false when one of its characters changed', () => {
		const after: CharState[] = ['correct', 'pending', 'incorrect', 'pending'];

		expect(sameWordStates(before, after, 1, 3)).toBe(false);
	});

	it('ignores characters outside the word', () => {
		const after: CharState[] = ['correct', 'pending', 'pending', 'correct'];

		expect(sameWordStates(before, after, 1, 3)).toBe(true);
	});
});

describe('CHAR_CLASSES', () => {
	it('gives each state its own colour', () => {
		const colours = Object.values(CHAR_CLASSES).map(
			(classes) => classes.match(/\btext-typing-[\w-]+/)?.[0]
		);

		expect(new Set(colours).size).toBe(4);
	});

	it('keeps a wrong character apart in forced colours, where colours go', () => {
		expect(CHAR_CLASSES.incorrect).toContain('forced-colors:underline');
		expect(CHAR_CLASSES.pending).toContain(
			'forced-colors:text-[color:GrayText]'
		);
	});
});
