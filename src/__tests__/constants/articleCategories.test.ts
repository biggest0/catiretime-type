import { describe, expect, it } from 'vitest';

import {
	ARTICLE_CATEGORIES,
	isArticleCategory,
} from '@/constants/articleCategories';

describe('ARTICLE_CATEGORIES', () => {
	it("is Çatire Time's list of categories, in its order (owner, 11f: Ca)", () => {
		expect(ARTICLE_CATEGORIES).toEqual([
			'world',
			'lifestyle',
			'science',
			'technology',
			'business',
			'sport',
			'politics',
			'other',
		]);
	});

	it.each(['world', 'other'])('knows %s', (slug) => {
		expect(isArticleCategory(slug)).toBe(true);
	});

	it.each(['World', 'all', '', 'cats', 42, null])(
		'refuses %j, which is no category',
		(value) => {
			expect(isArticleCategory(value)).toBe(false);
		}
	);
});
