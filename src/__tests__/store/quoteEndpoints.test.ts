import { afterEach, describe, expect, it, vi } from 'vitest';

import type { QuoteDTO } from '@/types/quoteDto';
import type { Quote } from '@/types/quoteTypes';

const LIST = '/api/typing/quotes';

/** A quote as the backend sends it: an original sentence (plan §5.4). */
const sent: QuoteDTO = {
	_id: 'q1',
	text: 'The cat on the third floor keeps its own hours.',
	author: 'Mara Quill',
	lang: 'en',
	tags: ['cats'],
	length: 'short',
};

/** The same quote as the app reads it. */
const read: Quote = {
	id: 'q1',
	text: 'The cat on the third floor keeps its own hours.',
	author: 'Mara Quill',
	lang: 'en',
	tags: ['cats'],
	lengthBand: 'short',
};

/** What the backend also sends, which the app doesn't read yet. */
const unread = { char_count: 48, license: 'original' };

/**
 * Loads fresh copies of the API and the Redux store, as a page load does,
 * so no test sees another's cache.
 *
 * @returns The store to dispatch to and the quote endpoints.
 */
async function setup() {
	vi.resetModules();
	const { store } = await import('@/store/store');
	const { quoteEndpoints } = await import('@/store/api/quoteEndpoints');
	return { store, endpoints: quoteEndpoints.endpoints };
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

describe('quoteEndpoints.getQuotesPage (plan 12.3a)', () => {
	const page = { page: 2, limit: 10, lang: 'fr' as const };

	it("asks the list for one page, in the page's language", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [], count: 0 });

		await store.dispatch(endpoints.getQuotesPage.initiate(page));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(LIST);
		// no filter asked for: none sent
		expect(names).toEqual(['lang', 'limit', 'page']);
		expect(params.get('page')).toBe('2');
		expect(params.get('limit')).toBe('10');
		expect(params.get('lang')).toBe('fr');
	});

	it('sends each filter given, as one value, the length by its name there', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [], count: 0 });

		await store.dispatch(
			endpoints.getQuotesPage.initiate({
				...page,
				lengthBand: 'long',
				author: 'Quill & Arden',
				tag: 'cats',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['author', 'lang', 'length', 'limit', 'page', 'tag']);
		expect(params.get('length')).toBe('long');
		expect(params.get('author')).toBe('Quill & Arden');
		expect(params.get('tag')).toBe('cats');
	});

	it("gives the app's quotes, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ quotes: [{ ...sent, ...unread }], count: 1 });

		const result = await store.dispatch(endpoints.getQuotesPage.initiate(page));

		expect(result.data).toEqual({ quotes: [read], count: 1 });
	});

	it('gives a failed list as an error, with no data, instead of throwing', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Unexpected Error', code: 'INTERNAL_ERROR' }, 500);

		const result = await store.dispatch(endpoints.getQuotesPage.initiate(page));

		expect(result.isError).toBe(true);
		expect(result.data).toBeUndefined();
	});
});

describe('quoteEndpoints.getRandomQuotes (plan 12.3a, as the articles: handoff §20)', () => {
	const ask = {
		count: 2,
		exclude: ['q2', 'q3'],
		lang: 'fr' as const,
		entry: 'k1',
	};

	it("asks for random quotes in the page's language, leaving some out", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [] });

		await store.dispatch(endpoints.getRandomQuotes.initiate(ask));

		const { path, names, params } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/random`);
		// the entry is the cache's, never sent
		expect(names).toEqual(['count', 'exclude', 'lang']);
		expect(params.get('count')).toBe('2');
		expect(params.get('exclude')).toBe('q2,q3');
		expect(params.get('lang')).toBe('fr');
	});

	it('sends no exclude when none is left out', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [] });

		await store.dispatch(
			endpoints.getRandomQuotes.initiate({ ...ask, exclude: [] })
		);

		expect(addressOf(received[0]).names).toEqual(['count', 'lang']);
	});

	it('sends the search and the length when there are some', async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [] });

		await store.dispatch(
			endpoints.getRandomQuotes.initiate({
				...ask,
				q: 'cat & dog',
				lengthBand: 'medium',
			})
		);

		const { names, params } = addressOf(received[0]);
		expect(names).toEqual(['count', 'exclude', 'lang', 'length', 'q']);
		expect(params.get('q')).toBe('cat & dog');
		expect(params.get('length')).toBe('medium');
	});

	it("gives the app's quotes, never the backend's shape", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ quotes: [{ ...sent, ...unread }] });

		const result = await store.dispatch(
			endpoints.getRandomQuotes.initiate(ask)
		);

		expect(result.data).toEqual([read]);
	});

	it('asks once per entry, and again for a new one asking the same', async () => {
		// the same address answers differently each time: an entry keeps its
		// answer, so a render never changes the text it got
		const { store, endpoints } = await setup();
		const received = fakeServer({ quotes: [] });

		await store.dispatch(endpoints.getRandomQuotes.initiate(ask));
		await store.dispatch(endpoints.getRandomQuotes.initiate(ask));
		await store.dispatch(
			endpoints.getRandomQuotes.initiate({ ...ask, entry: 'k2' })
		);

		expect(received).toHaveLength(2);
	});

	it('gives "none left" as a 404 error with its code', async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'No matching quote', code: 'NO_MATCH' }, 404);

		const result = await store.dispatch(
			endpoints.getRandomQuotes.initiate(ask)
		);

		expect(result.error).toEqual({
			status: 404,
			data: { error: 'No matching quote', code: 'NO_MATCH' },
		});
	});
});

describe('quoteEndpoints.getQuote (plan 12.3a)', () => {
	it("asks for one quote by its id alone, and gives the app's shape", async () => {
		const { store, endpoints } = await setup();
		const received = fakeServer({ ...sent, ...unread });

		const result = await store.dispatch(endpoints.getQuote.initiate('q1'));

		const { path, names } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/q1`);
		// a quote is in its own language: none asked
		expect(names).toEqual([]);
		expect(result.data).toEqual(read);
	});

	it('keeps an id with a slash or a question mark inside its own part of the path', async () => {
		// the id will come from the page's address, which anyone can write:
		// '../' left as it is would send the request to another route (K92)
		const { store, endpoints } = await setup();
		const received = fakeServer(sent);

		await store.dispatch(endpoints.getQuote.initiate('../auth/user?x=1'));

		const { path, names } = addressOf(received[0]);
		expect(path).toBe(`${LIST}/..%2Fauth%2Fuser%3Fx%3D1`);
		expect(names).toEqual([]);
	});

	it("gives a quote the backend doesn't have as a 404 error with its code", async () => {
		const { store, endpoints } = await setup();
		fakeServer({ error: 'Quote not found', code: 'QUOTE_NOT_FOUND' }, 404);

		const result = await store.dispatch(endpoints.getQuote.initiate('gone'));

		expect(result.isError).toBe(true);
		expect(result.error).toEqual({
			status: 404,
			data: { error: 'Quote not found', code: 'QUOTE_NOT_FOUND' },
		});
	});
});
