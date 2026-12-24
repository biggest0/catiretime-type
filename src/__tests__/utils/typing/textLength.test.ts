import { describe, expect, it } from 'vitest';

import type { TextSegment, Typography } from '@/types/typingTypes';
import { prepareText } from '@/utils/typing/prepareText';
import { textLength } from '@/utils/typing/textLength';

/**
 * The length of a one-paragraph text.
 *
 * @param text - The text.
 * @param typography - How it's prepared (exact by default: nothing expanded).
 * @returns Its words and characters.
 */
function lengthOf(text: string, typography: Typography = 'exact') {
	return textLength(prepareText([{ text, breakAfter: 'end' }], typography));
}

describe('textLength', () => {
	it('counts every character to type, spaces included, and each word', () => {
		expect(lengthOf('The cat sat by the door.')).toEqual({
			words: 6,
			characters: 24,
		});
	});

	it('counts no word for French punctuation set apart (mot :)', () => {
		expect(lengthOf('Le chat dit : non.')).toEqual({
			words: 4,
			characters: 18,
		});
	});

	it('counts no word for a dash between spaces', () => {
		expect(lengthOf('yes — no')).toEqual({ words: 2, characters: 8 });
	});

	it('counts a word joined by an apostrophe as one (l’espoir)', () => {
		expect(lengthOf('l’espoir')).toEqual({ words: 1, characters: 8 });
	});

	it('counts a number as a word', () => {
		expect(lengthOf('45 km')).toEqual({ words: 2, characters: 5 });
	});

	it('counts a line break as a character: Enter is a key', () => {
		const segments: TextSegment[] = [
			{ text: 'ab', breakAfter: 'line' },
			{ text: 'cd', breakAfter: 'end' },
		];

		expect(textLength(prepareText(segments, 'exact'))).toEqual({
			words: 2,
			characters: 5,
		});
	});

	it('counts what is typed: relaxed typography types œ as oe', () => {
		expect(lengthOf('cœur', 'relaxed')).toEqual({
			words: 1,
			characters: 5,
		});
		expect(lengthOf('cœur', 'exact')).toEqual({
			words: 1,
			characters: 4,
		});
	});

	it('gives 0 and 0 for no text', () => {
		expect(textLength(prepareText([], 'exact'))).toEqual({
			words: 0,
			characters: 0,
		});
	});
});
