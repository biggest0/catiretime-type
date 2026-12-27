import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ArticleDetailDTO, ArticleInfoDTO } from '@/types/articleDto';

const LIST = '/api/articles';

const brief: ArticleInfoDTO = {
	_id: 'a1',
	title: 'Cat Wins Election',
	summary: 'A landslide.',
	date_published: '2026-03-27T10:00:00.000Z',
	main_category: 'politics',
	sub_category: ['government'],
};

const detail: ArticleDetailDTO = {
	...brief,
	paragraphs: ['First paragraph.', 'Second paragraph.'],
};

/** What the by-id route also sends: the report the satire is about (unread). */
const report = { source: 'Catire Press', url: 'https://example.com/report/a1' };

/**
 * Loads fresh copies of the API and the Redux store, as a page load does,
 * so no test sees another's cache.
 *
 * @returns The store to dispatch to and the article endpoints.
 */
async function setup() {
	vi.resetModules();
	const { store } = await import('@/store/store');
	const { articleEndpoints } = await import('@/store/api/articleEndpoints');
	return { store, endpoints: articleEndpoints.endpoints };
}

/**
 * Replaces fetch with a fake server that gives every request the same
 * answer, and records what it was sent.
 *
 * @param body - The answer's JSON.
 * @param status - The answer's status (200 by default).
 * @returns The requests received, in order.
 */
function fakeServer(body: unknown, status = 200): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		// a new Response each time: a body can be read only once
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return received;
}

/**
 * The address a request was sent to, as the server reads it.
 *
 * @param request - The request.
 * @returns Its path, and its query's names (sorted) and values.
 */
function addressOf(request: Request) {
	const url = new URL(request.url);
	return {
		path: url.pathname,
		names: [...url.searchParams.keys()].sort(),
		params: url.searchParams,
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('articleEndpoints.getArticlesPage', () => {
	it("asks the list for one page, in the page's language", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [], count: 0 });

		await store.dispatch(
			endpoints.getArticlesPage.initiate({ page: 2, limit: 12, lang: 'fr' })
		);

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(LIST);
		// no category asked for: the backend gives every category
		expect(names).toEqual(['lang', 'limit', 'page']);
		expect(params.get('page')).toBe('2');
		expect(params.get('limit')).toBe('12');
		expect(params.get('lang')).toBe('fr');
	});

	it('sends a category as one value, even with an & and spaces in it', async () => {
		// Çatire's F015: a hand-built query string split "Food & drink" in two
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [], count: 0 });

		await store.dispatch(
			endpoints.getArticlesPage.initiate({
				page: 1,
				limit: 12,
				category: 'Food & drink',
				lang: 'en',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['category', 'lang', 'limit', 'page']);
		expect(params.get('category')).toBe('Food & drink');
	});

	it("gives the app's articles, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({
			articles: [{ ...brief, viewed: 10, like_count: 2 }],
			count: 1,
		});

		const result = await store.dispatch(
			endpoints.getArticlesPage.initiate({ page: 1, limit: 12, lang: 'en' })
		);

		expect(result.data).toEqual({
			articles: [
				{
					id: 'a1',
					title: 'Cat Wins Election',
					summary: 'A landslide.',
					datePublishedIso: '2026-03-27T10:00:00.000Z',
					mainCategory: 'politics',
					subCategory: ['government'],
				},
			],
			count: 1,
		});
	});

	it('keeps a page per language: the same page is asked for once, another language again', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [], count: 0 });
		const page = { page: 1, limit: 12 };

		await store.dispatch(
			endpoints.getArticlesPage.initiate({ ...page, lang: 'en' })
		);
		await store.dispatch(
			endpoints.getArticlesPage.initiate({ ...page, lang: 'en' })
		);
		await store.dispatch(
			endpoints.getArticlesPage.initiate({ ...page, lang: 'fr' })
		);

		expect(
			received.map((request) => addressOf(request).params.get('lang'))
		).toEqual(['en', 'fr']);
	});

	it('gives a failed list as an error, with no data, instead of throwing', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Internal server error', code: 'INTERNAL_ERROR' }, 500);

		const result = await store.dispatch(
			endpoints.getArticlesPage.initiate({ page: 1, limit: 12, lang: 'en' })
		);

		expect(result.isError).toBe(true);
		expect(result.data).toBeUndefined();
	});
});

describe('articleEndpoints.getArticleDetail', () => {
	it("asks for one article, in the page's language, and gives the app's shape", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ ...detail, ...report });

		const result = await store.dispatch(
			endpoints.getArticleDetail.initiate({ id: 'a1', lang: 'fr' })
		);

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/a1`);
		expect(names).toEqual(['lang']);
		expect(params.get('lang')).toBe('fr');
		expect(result.data).toEqual({
			id: 'a1',
			title: 'Cat Wins Election',
			summary: 'A landslide.',
			datePublishedIso: '2026-03-27T10:00:00.000Z',
			mainCategory: 'politics',
			subCategory: ['government'],
			paragraphs: ['First paragraph.', 'Second paragraph.'],
		});
	});

	it('keeps an id with a slash or a question mark inside its own part of the path', async () => {
		// The id will come from the page's address, which anyone can write. Put
		// in the path as it is, '../' would climb out of the articles and send
		// the request, with the visitor's cookies, to another route (checked:
		// the browser's URL rules turn /api/articles/../auth into /api/auth).
		const { store, endpoints } = await setup();
		const received = fakeServer(detail);

		await store.dispatch(
			endpoints.getArticleDetail.initiate({
				id: '../auth/user?x=1',
				lang: 'en',
			})
		);

		const { path, names } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/..%2Fauth%2Fuser%3Fx%3D1`);
		expect(names).toEqual(['lang']);
	});

	it("gives an article the backend doesn't have as a 404 error with its code", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Article not found', code: 'ARTICLE_NOT_FOUND' }, 404);

		const result = await store.dispatch(
			endpoints.getArticleDetail.initiate({ id: 'gone', lang: 'en' })
		);

		expect(result.isError).toBe(true);
		expect(result.error).toEqual({
			status: 404,
			data: { error: 'Article not found', code: 'ARTICLE_NOT_FOUND' },
		});
	});
});

describe('articleEndpoints.getRandomArticles (plan 11g-2, handoff §20)', () => {
	const ask = {
		count: 3,
		exclude: ['a2', 'a3'],
		lang: 'fr' as const,
		entry: 'k1',
	};

	it("asks for random articles in the page's language, leaving some out", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [] });

		await store.dispatch(endpoints.getRandomArticles.initiate(ask));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/random`);
		// the entry is the cache's, never sent
		expect(names).toEqual(['count', 'exclude', 'lang']);
		expect(params.get('count')).toBe('3');
		expect(params.get('exclude')).toBe('a2,a3');
		expect(params.get('lang')).toBe('fr');
	});

	it('sends no exclude when none is left out', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [] });

		await store.dispatch(
			endpoints.getRandomArticles.initiate({ ...ask, exclude: [] })
		);

		expect(addressOf(received[0]).names).toEqual(['count', 'lang']);
	});

	it('sends the search, as one value, when there is one (plan 11g-3b)', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [] });

		await store.dispatch(
			endpoints.getRandomArticles.initiate({ ...ask, q: 'cat & dog' })
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['count', 'exclude', 'lang', 'q']);
		expect(params.get('q')).toBe('cat & dog');
	});

	it("gives the app's articles, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ articles: [{ ...detail, ...report }] });

		const result = await store.dispatch(
			endpoints.getRandomArticles.initiate(ask)
		);

		expect(result.data).toEqual([
			{
				id: 'a1',
				title: 'Cat Wins Election',
				summary: 'A landslide.',
				datePublishedIso: '2026-03-27T10:00:00.000Z',
				mainCategory: 'politics',
				subCategory: ['government'],
				paragraphs: ['First paragraph.', 'Second paragraph.'],
			},
		]);
	});

	it('asks once per entry, and again for a new one asking the same', async () => {
		// the same address answers differently each time: an entry keeps
		// its answer, so a render never changes the text it got
		const { store, endpoints } = await setup();
		const received = fakeServer({ articles: [] });

		await store.dispatch(endpoints.getRandomArticles.initiate(ask));
		await store.dispatch(endpoints.getRandomArticles.initiate(ask));
		await store.dispatch(
			endpoints.getRandomArticles.initiate({ ...ask, entry: 'k2' })
		);

		expect(received).toHaveLength(2);
	});

	it('gives "none left" as a 404 error with its code', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'No matching article', code: 'NO_MATCH' }, 404);

		const result = await store.dispatch(
			endpoints.getRandomArticles.initiate(ask)
		);

		expect(result.error).toEqual({
			status: 404,
			data: { error: 'No matching article', code: 'NO_MATCH' },
		});
	});
});
