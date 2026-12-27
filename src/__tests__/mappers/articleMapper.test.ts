import { describe, expect, it } from 'vitest';

import {
	mapDTOtoArticleDetail,
	mapDTOtoArticleInfo,
} from '@/mappers/articleMapper';
import type { ArticleDetailDTO, ArticleInfoDTO } from '@/types/articleDto';

/**
 * A brief as the backend sends it.
 *
 * @param overrides - Fields to change.
 * @returns The brief.
 */
function briefDTO(overrides: Partial<ArticleInfoDTO> = {}): ArticleInfoDTO {
	return {
		_id: 'abc123',
		title: 'Cat Parliament',
		summary: 'A tabby named Lord Whiskers took over',
		date_published: '2026-03-20T00:00:00.000Z',
		main_category: 'politics',
		sub_category: ['government', 'cats'],
		...overrides,
	};
}

/**
 * An article as the by-id route sends it.
 *
 * @param overrides - Fields to change.
 * @returns The article.
 */
function detailDTO(
	overrides: Partial<ArticleDetailDTO> = {}
): ArticleDetailDTO {
	return {
		...briefDTO({ _id: 'detail999', main_category: 'business' }),
		paragraphs: ['Paragraph one.', 'Paragraph two.'],
		...overrides,
	};
}

/** What the backend also sends, which this app doesn't read. */
const UNREAD_FIELDS = { content_type: 'satire', viewed: 1234, like_count: 42 };

/**
 * What the by-id route also sends: the news report the satire is about. Not
 * shown, as on Çatire Time (owner, 11c: 1a), so not read.
 */
const REPORT_FIELDS = {
	source: 'Catire Press',
	url: 'https://example.com/report/detail999',
};

describe('mapDTOtoArticleInfo', () => {
	it("gives every field the app's name", () => {
		expect(mapDTOtoArticleInfo(briefDTO())).toEqual({
			id: 'abc123',
			title: 'Cat Parliament',
			summary: 'A tabby named Lord Whiskers took over',
			datePublishedIso: '2026-03-20T00:00:00.000Z',
			mainCategory: 'politics',
			subCategory: ['government', 'cats'],
		});
	});

	it('keeps the date as the backend sent it (the page formats it)', () => {
		const brief = briefDTO({ date_published: '2026-01-15T12:00:00.000Z' });

		expect(mapDTOtoArticleInfo(brief).datePublishedIso).toBe(
			'2026-01-15T12:00:00.000Z'
		);
	});

	it('leaves behind what the app does not read', () => {
		const sent = { ...briefDTO(), ...UNREAD_FIELDS };

		const info = mapDTOtoArticleInfo(sent);

		for (const name of [...Object.keys(UNREAD_FIELDS), 'main_category']) {
			expect(info).not.toHaveProperty(name);
		}
	});

	it('leaves the summary out, not undefined, when the backend sent none', () => {
		const brief = briefDTO();
		delete brief.summary;

		expect(mapDTOtoArticleInfo(brief)).not.toHaveProperty('summary');
	});

	it('keeps an empty summary (the backend writes one for a new article)', () => {
		expect(mapDTOtoArticleInfo(briefDTO({ summary: '' })).summary).toBe('');
	});
});

describe('mapDTOtoArticleDetail', () => {
	it("gives every field the app's name, the paragraphs as sent", () => {
		expect(mapDTOtoArticleDetail(detailDTO())).toEqual({
			id: 'detail999',
			title: 'Cat Parliament',
			summary: 'A tabby named Lord Whiskers took over',
			datePublishedIso: '2026-03-20T00:00:00.000Z',
			mainCategory: 'business',
			subCategory: ['government', 'cats'],
			paragraphs: ['Paragraph one.', 'Paragraph two.'],
		});
	});

	it('leaves behind what the app does not read', () => {
		const sent = { ...detailDTO(), ...UNREAD_FIELDS, ...REPORT_FIELDS };

		const detail = mapDTOtoArticleDetail(sent);

		for (const name of Object.keys({ ...UNREAD_FIELDS, ...REPORT_FIELDS })) {
			expect(detail).not.toHaveProperty(name);
		}
	});

	it('keeps an article with no paragraphs as one with none', () => {
		expect(
			mapDTOtoArticleDetail(detailDTO({ paragraphs: [] })).paragraphs
		).toEqual([]);
	});

	it('leaves the summary out when the backend sent none', () => {
		const detail = detailDTO();
		delete detail.summary;

		expect(mapDTOtoArticleDetail(detail)).not.toHaveProperty('summary');
	});
});
