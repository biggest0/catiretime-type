import { describe, expect, it } from 'vitest';

import type { TextSegment } from '@/types/typingTypes';
import { matchesSearch } from '@/utils/typing/textSearch';

/**
 * A text of two paragraphs, as the Practice texts are.
 *
 * @param first - The first paragraph.
 * @param second - The second.
 * @returns Its segments.
 */
const text = (first: string, second = 'The end.'): TextSegment[] => [
	{ text: first, breakAfter: 'paragraph' },
	{ text: second, breakAfter: 'end' },
];

const CAT = text('The cat on the third floor watches the rain.');

describe('matchesSearch (plan 11g-3b)', () => {
	it('finds the words as typed, anywhere in the text', () => {
		expect(matchesSearch(CAT, 'third floor', 'en')).toBe(true);
		expect(matchesSearch(CAT, 'The end', 'en')).toBe(true);
		expect(matchesSearch(CAT, 'dog', 'en')).toBe(false);
	});

	it('ignores letter case (owner, 11g-3: 4a)', () => {
		expect(matchesSearch(CAT, 'THE CAT', 'en')).toBe(true);
		expect(matchesSearch(CAT, 'Rain', 'en')).toBe(true);
	});

	it('matches part of a word: the words as typed, nothing more', () => {
		expect(matchesSearch(CAT, 'flo', 'en')).toBe(true);
	});

	it('takes a straight apostrophe or quote for a curly one, and back (owner, 11g-3b: 4a)', () => {
		const curly = text('“Don’t,” she said.');

		expect(matchesSearch(curly, "don't", 'en')).toBe(true);
		expect(matchesSearch(curly, '"Don', 'en')).toBe(true);
		expect(matchesSearch(text("It's late."), 'it’s', 'en')).toBe(true);
	});

	it('takes a plain space for a no-break one (French), as the typing does', () => {
		const french = text(
			'Le bus de 7\u00a0h\u00a015 passe à l’heure\u00a0: «\u00a0enfin\u00a0».'
		);

		expect(matchesSearch(french, '7 h 15', 'fr')).toBe(true);
		expect(matchesSearch(french, 'heure :', 'fr')).toBe(true);
		// guillemets hold a space inside, in French: « enfin »
		expect(matchesSearch(french, '" enfin "', 'fr')).toBe(true);
	});

	it('keeps accents: another accent is another word (11g-3: 4a, not b)', () => {
		const french = text('Le café est fermé.');

		expect(matchesSearch(french, 'café', 'fr')).toBe(true);
		expect(matchesSearch(french, 'cafe', 'fr')).toBe(false);
	});

	it('finds an accent typed as two characters (NFD) in one written as one', () => {
		expect(matchesSearch(text('Le café.'), 'cafe\u0301', 'fr')).toBe(true);
	});

	it('does not join the end of one paragraph to the start of the next', () => {
		expect(matchesSearch(text('One cat.', 'Two dogs.'), 'cat. two', 'en')).toBe(
			false
		);
		expect(matchesSearch(text('One cat.', 'Two dogs.'), 'cat.two', 'en')).toBe(
			false
		);
	});
});
