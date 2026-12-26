import { describe, expect, it } from 'vitest';

import type { TextSegment } from '@/types/typingTypes';
import { paragraphRun } from '@/utils/typing/paragraphRun';

/** An article's two paragraphs, as `mapArticleDetailToTypingText` gives them. */
const ARTICLE: readonly TextSegment[] = [
	{ text: 'First.', breakAfter: 'paragraph' },
	{ text: 'Second.', breakAfter: 'end' },
];

/**
 * The paragraphs' texts, each with what follows it.
 *
 * @param segments - A run's segments.
 * @returns E.g. `['First. end']`.
 */
const shown = (segments: readonly TextSegment[]) =>
	segments.map(({ text, breakAfter }) => `${text} ${breakAfter}`);

describe('paragraphRun', () => {
	it('takes one paragraph from the first, the text ending after it, the next run from 2', () => {
		const run = paragraphRun(ARTICLE, 1, 1);

		expect(shown(run.segments)).toEqual(['First. end']);
		expect(run.nextFrom).toBe(2);
	});

	it('takes the last paragraph, with no next run in this article', () => {
		const run = paragraphRun(ARTICLE, 2, 1);

		expect(shown(run.segments)).toEqual(['Second. end']);
		expect(run.nextFrom).toBeNull();
	});

	it('takes two, a paragraph break between them: the whole article', () => {
		const run = paragraphRun(ARTICLE, 1, 2);

		expect(shown(run.segments)).toEqual(['First. paragraph', 'Second. end']);
		expect(run.nextFrom).toBeNull();
	});

	it('takes what is left when more are asked for (owner, 11e: 3a)', () => {
		expect(shown(paragraphRun(ARTICLE, 1, 4).segments)).toEqual([
			'First. paragraph',
			'Second. end',
		]);
		expect(shown(paragraphRun(ARTICLE, 2, 3).segments)).toEqual([
			'Second. end',
		]);
	});

	it('starts from the first for a from past the end (a link that no longer fits)', () => {
		const run = paragraphRun(ARTICLE, 5, 1);

		expect(shown(run.segments)).toEqual(['First. end']);
		expect(run.nextFrom).toBe(2);
	});

	it('leaves the segments given as they were', () => {
		const given = ARTICLE.map((segment) => ({ ...segment }));

		paragraphRun(given, 1, 1);

		expect(given).toEqual(ARTICLE);
	});
});
