import { describe, expect, it } from 'vitest';

import { PARENT_SITE } from '@/constants/site';
import { mapArticleDetailToTypingText } from '@/mappers/typingTextMapper';
import type { ArticleDetail } from '@/types/articleTypes';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

/**
 * An article as the app has it (11b's `ArticleDetail`).
 *
 * @param overrides - Fields to change.
 * @returns The article.
 */
function article(overrides: Partial<ArticleDetail> = {}): ArticleDetail {
	return {
		id: ID,
		title: 'Cat Wins Election',
		summary: 'A landslide.',
		datePublishedIso: '2026-03-27T10:00:00.000Z',
		mainCategory: 'politics',
		subCategory: ['government'],
		paragraphs: ['First paragraph.', 'Second paragraph.'],
		...overrides,
	};
}

describe('mapArticleDetailToTypingText', () => {
	it('gives each paragraph a segment, a paragraph break between, the end after the last', () => {
		expect(mapArticleDetailToTypingText(article()).segments).toEqual([
			{ text: 'First paragraph.', breakAfter: 'paragraph' },
			{ text: 'Second paragraph.', breakAfter: 'end' },
		]);
	});

	it('ends a one-paragraph article after its paragraph', () => {
		const text = mapArticleDetailToTypingText(
			article({ paragraphs: ['Only one.'] })
		);

		expect(text.segments).toEqual([{ text: 'Only one.', breakAfter: 'end' }]);
	});

	it('gives an article with no paragraphs no segments', () => {
		const text = mapArticleDetailToTypingText(article({ paragraphs: [] }));

		expect(text.segments).toEqual([]);
	});

	it('keeps the text as the backend sent it: the engine cleans it, in one place', () => {
		const paragraph = '  Two  spaces, and one at the end. ';

		const text = mapArticleDetailToTypingText(
			article({ paragraphs: [paragraph] })
		);

		expect(text.segments[0].text).toBe(paragraph);
	});

	it('is an article, with its id and title, and says it is satire', () => {
		const text = mapArticleDetailToTypingText(article());

		expect(text).toMatchObject({
			id: ID,
			kind: 'article',
			title: 'Cat Wins Election',
			isSatire: true,
		});
	});

	it('credits Çatire Time, with the address of the article there (owner, 11c: 1a)', () => {
		expect(mapArticleDetailToTypingText(article()).attribution).toEqual({
			publisher: PARENT_SITE.name,
			sourceUrl: `${PARENT_SITE.url}/article/${ID}`,
		});
	});

	it('keeps the id inside its own part of that address', () => {
		const text = mapArticleDetailToTypingText(article({ id: 'a/b?c' }));

		expect(text.attribution.sourceUrl).toBe(
			`${PARENT_SITE.url}/article/a%2Fb%3Fc`
		);
	});

	it('leaves the article as it was', () => {
		const given = article();
		const before = structuredClone(given);

		mapArticleDetailToTypingText(given);

		expect(given).toEqual(before);
	});
});
