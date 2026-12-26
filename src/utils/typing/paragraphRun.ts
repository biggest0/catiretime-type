import type { TextSegment } from '@/types/typingTypes';

/** The paragraphs one run takes, and where the next run starts. */
export interface ParagraphRun {
	/** The run's text: the paragraphs taken, the end after the last. */
	segments: TextSegment[];
	/** The paragraph the next run starts from, or `null` past the last. */
	nextFrom: number | null;
}

/**
 * Takes a run's paragraphs from a text (plan 11e, D13): `count` of them in
 * order from paragraph `from` (from 1), a paragraph break between them and
 * the end after the last. Fewer when fewer are left (owner, 11e: 3a); a
 * `from` past the end starts from the first (an address that no longer
 * fits the article still opens it). Each segment is a paragraph, as
 * `mapArticleDetailToTypingText` gives them.
 *
 * @param segments - The whole text's paragraphs.
 * @param from - The paragraph to start from, from 1.
 * @param count - How many to take (the setting, 1 to 4).
 * @returns The run's segments and where the next run starts, e.g.
 *   `{ segments: [{ text, breakAfter: 'end' }], nextFrom: 2 }`.
 */
export function paragraphRun(
	segments: readonly TextSegment[],
	from: number,
	count: number
): ParagraphRun {
	const start = from <= segments.length ? from : 1;
	const taken = segments.slice(start - 1, start - 1 + count);
	const next = start + taken.length;

	return {
		segments: taken.map(({ text }, index) => ({
			text,
			breakAfter: index === taken.length - 1 ? 'end' : 'paragraph',
		})),
		nextFrom: next <= segments.length ? next : null,
	};
}
