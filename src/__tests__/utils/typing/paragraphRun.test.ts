import { describe, expect, it } from 'vitest';

import type { TextSegment } from '@/types/typingTypes';
import { paragraphRun, type RunArticle } from '@/utils/typing/paragraphRun';

/**
 * An article of the run, its paragraphs as `mapArticleDetailToTypingText`
 * gives them.
 *
 * @param id - Its id (one letter, here).
 * @param count - How many paragraphs it has.
 * @returns E.g. `{ id: 'A', segments: [A1, A2] }`.
 */
function article(id: string, count = 2): RunArticle {
	return {
		id,
		segments: Array.from({ length: count }, (_, index) => ({
			text: `${id}${index + 1}.`,
			breakAfter: index === count - 1 ? 'end' : 'paragraph',
		})),
	};
}

const A = article('A');
const B = article('B');
const C = article('C');

/**
 * The paragraphs' texts, each with what follows it.
 *
 * @param segments - A run's segments.
 * @returns E.g. `['A1. end']`.
 */
const shown = (segments: readonly TextSegment[]) =>
	segments.map(({ text, breakAfter }) => `${text} ${breakAfter}`);

/** The ids of the articles a run took paragraphs from. */
const ids = (taken: readonly RunArticle[]) => taken.map(({ id }) => id);

describe('paragraphRun', () => {
	it('takes one paragraph from the first, the text ending after it, the next run from 2', () => {
		const run = paragraphRun([A], 1, 1);

		expect(shown(run.segments)).toEqual(['A1. end']);
		expect(ids(run.taken)).toEqual(['A']);
		expect(run.missing).toBe(0);
		expect(run.next).toEqual({ ids: ['A'], from: 2 });
	});

	it('takes the last paragraph; the next run has no article left (random ones)', () => {
		const run = paragraphRun([A], 2, 1);

		expect(shown(run.segments)).toEqual(['A2. end']);
		expect(run.next).toEqual({ ids: [], from: 1 });
	});

	it('takes two, a paragraph break between them: the whole article', () => {
		const run = paragraphRun([A], 1, 2);

		expect(shown(run.segments)).toEqual(['A1. paragraph', 'A2. end']);
		expect(run.missing).toBe(0);
		expect(run.next).toEqual({ ids: [], from: 1 });
	});

	it('goes on into the next article listed, a paragraph break between (plan 11g-2)', () => {
		const run = paragraphRun([A, B], 1, 3);

		expect(shown(run.segments)).toEqual([
			'A1. paragraph',
			'A2. paragraph',
			'B1. end',
		]);
		expect(ids(run.taken)).toEqual(['A', 'B']);
		// Next carries on in B, from its second paragraph
		expect(run.next).toEqual({ ids: ['B'], from: 2 });
	});

	it("starts in the first from the address's paragraph, the others from their first", () => {
		const run = paragraphRun([A, B, C], 2, 4);

		expect(shown(run.segments)).toEqual([
			'A2. paragraph',
			'B1. paragraph',
			'B2. paragraph',
			'C1. end',
		]);
		expect(ids(run.taken)).toEqual(['A', 'B', 'C']);
		expect(run.next).toEqual({ ids: ['C'], from: 2 });
	});

	it('keeps an article listed but not reached for the next run', () => {
		const run = paragraphRun([A, B], 1, 2);

		expect(ids(run.taken)).toEqual(['A']);
		expect(run.next).toEqual({ ids: ['B'], from: 1 });
	});

	it('says how many paragraphs the listed articles could not give (owner, 11e: 3a)', () => {
		expect(paragraphRun([A], 1, 4)).toMatchObject({ missing: 2 });
		expect(paragraphRun([A], 2, 3)).toMatchObject({ missing: 2 });
		expect(paragraphRun([A, B], 2, 4)).toMatchObject({ missing: 1 });
	});

	it('gives nothing, all of it missing, with no article listed (random ones to come)', () => {
		const run = paragraphRun([], 1, 3);

		expect(run.segments).toEqual([]);
		expect(run.taken).toEqual([]);
		expect(run.missing).toBe(3);
		expect(run.next).toEqual({ ids: [], from: 1 });
	});

	it('starts from the first for a from past the end (a link that no longer fits)', () => {
		const run = paragraphRun([A], 5, 1);

		expect(shown(run.segments)).toEqual(['A1. end']);
		expect(run.next).toEqual({ ids: ['A'], from: 2 });
	});

	it('passes over an article with no paragraphs, crediting it nothing', () => {
		const run = paragraphRun([A, article('E', 0), B], 2, 2);

		expect(shown(run.segments)).toEqual(['A2. paragraph', 'B1. end']);
		expect(ids(run.taken)).toEqual(['A', 'B']);
	});

	it('starts the next run past an article with no paragraphs', () => {
		const run = paragraphRun([A, article('E', 0), B], 1, 2);

		expect(run.next).toEqual({ ids: ['B'], from: 1 });
	});

	it('gives back the articles themselves, so the page credits them', () => {
		expect(paragraphRun([A, B], 2, 2).taken).toEqual([A, B]);
	});

	it('leaves the articles given as they were', () => {
		const given = [A, B].map((one) => ({
			...one,
			segments: one.segments.map((segment) => ({ ...segment })),
		}));

		paragraphRun(given, 1, 3);

		expect(given).toEqual([A, B]);
	});
});
