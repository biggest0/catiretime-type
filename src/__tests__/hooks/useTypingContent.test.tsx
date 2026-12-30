import { act, screen, waitFor } from '@testing-library/react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { type TypingContent, useTypingContent } from '@/hooks/useTypingContent';
import i18n from '@/i18n/config';
import type { ParagraphCount } from '@/types/localStorageTypes';
import type { ArticleDetailDTO } from '@/types/articleDto';
import type { QuoteDTO } from '@/types/quoteDto';
import {
	type ChosenRequest,
	readSearch,
	readTextRequest,
} from '@/utils/typing/typingQuery';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

/**
 * The article as the backend sends it, its text in one language.
 *
 * @param lang - Which language's paragraphs.
 * @returns The answer's body.
 */
const articleIn = (lang: string): ArticleDetailDTO => ({
	_id: ID,
	title: `Cat Wins Election (${lang})`,
	summary: 'A landslide.',
	date_published: '2026-03-27T10:00:00.000Z',
	main_category: 'politics',
	sub_category: [],
	paragraphs: [`First paragraph (${lang}).`, `Second paragraph (${lang}).`],
});

/** Another article, by its id, as the backend sends it (11g-2). */
const otherArticle = (id: string, lang = 'en'): ArticleDetailDTO => ({
	...articleIn(lang),
	_id: id,
	title: `Other ${id.slice(0, 4)}`,
	paragraphs: [`${id.slice(0, 4)} one.`, `${id.slice(0, 4)} two.`],
});

/**
 * Replaces fetch: each answer in turn for the article (the last one again
 * after that), and records what was asked. Another article's id gets that
 * article, and the random route (11g-2) gives `random`'s.
 *
 * @param answers - Each answer's status and body; a body of `'hold'` never
 *   answers (a request still on its way).
 * @returns The requests, in order.
 */
function fakeServer(
	...answers: { status: number; body: unknown | 'hold' }[]
): Request[] {
	const received: Request[] = [];
	let asked = 0;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const url = new URL(request.url);
		const lang = url.searchParams.get('lang') ?? 'en';
		const id = url.pathname.split('/').pop()!;
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		if (id === 'random') {
			return json(200, {
				articles: random.map((one) => otherArticle(one, lang)),
			});
		}
		if (id !== ID) return json(200, otherArticle(id, lang));
		asked += 1;
		const { status, body } = answers[Math.min(asked, answers.length) - 1];
		if (body === 'hold') return new Promise<Response>(() => {});
		// the article in the language asked for, unless the body is given
		return json(status, body ?? articleIn(lang));
	});
	return received;
}

/** The random route's articles, by id (11g-2). */
let random: string[] = [];

/** What each render of the probe got, in order. */
let seen: TypingContent[] = [];

interface ProbeProps {
	request: ChosenRequest;
	/** Paragraphs a run takes; 2 (the whole article) unless a test says. */
	paragraphs?: ParagraphCount;
}

/**
 * Calls the hook and keeps what it gives, render by render.
 *
 * @param props - What the address asks for, and the hook's options.
 * @returns Nothing on screen.
 */
function Probe({ request, paragraphs = 2 }: ProbeProps) {
	seen.push(useTypingContent(request, { paragraphs, search: null }));
	return null;
}

/**
 * Calls the hook on the address's request, as the home page does: the
 * fill writes the articles it got into the address, and the request
 * follows (a probe given a fixed request would ask again for ever).
 *
 * @param props.paragraphs - Paragraphs a run takes.
 * @returns The address's query.
 */
function AddressProbe({ paragraphs }: { paragraphs: ParagraphCount }) {
	const [params] = useSearchParams();
	const request = readTextRequest(params);
	// a Practice text to pick isn't this file's: the first, here
	const chosen: ChosenRequest =
		request.type === 'practice'
			? { type: 'practice', id: request.id ?? 1 }
			: request;
	seen.push(
		useTypingContent(chosen, { paragraphs, search: readSearch(params) })
	);
	return <span data-testid="address">{useLocation().search}</span>;
}

/**
 * Renders the address probe.
 *
 * @param route - The page's address.
 * @param paragraphs - Paragraphs a run takes.
 * @returns What it got last, the address, and Testing Library's result.
 */
function renderAddressProbe(route: string, paragraphs: ParagraphCount) {
	seen = [];
	const result = renderWithProviders(<AddressProbe paragraphs={paragraphs} />, {
		route,
	});
	return {
		last: () => seen[seen.length - 1],
		address: () => screen.getByTestId('address').textContent,
		...result,
	};
}

/**
 * Renders the probe.
 *
 * @param request - What the address asks for.
 * @param options - The paragraphs a run takes.
 * @returns What it got last, and Testing Library's result.
 */
function renderProbe(
	request: ChosenRequest,
	options: Omit<ProbeProps, 'request'> = {}
) {
	seen = [];
	const result = renderWithProviders(<Probe request={request} {...options} />);
	return { last: () => seen[seen.length - 1], ...result };
}

/** A ready result's paragraphs, joined. */
const textOf = (content: TypingContent) =>
	content.status === 'ready'
		? content.segments.map(({ text }) => text).join(' | ')
		: content.status;

/** The ids of a ready result's articles, in order (11g-2). */
const creditedIds = (content: TypingContent) =>
	content.status === 'ready' ? content.texts.map(({ id }) => id) : [];

/** A ready result's segments (the array itself), or `null`. */
const segmentsOf = (content: TypingContent) =>
	content.status === 'ready' ? content.segments : null;

const SECOND = '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6';
const THIRD = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';

const ARTICLE: ChosenRequest = { type: 'article', ids: [ID], from: 1 };

/** The seventh Practice text, by its number. */
const SEVENTH = PRACTICE_TEXTS.find(({ id }) => id === 7)!;

beforeEach(() => {
	random = [SECOND, THIRD];
	// a new number at each call, as React Router makes each entry's key
	let call = 0;
	vi.spyOn(Math, 'random').mockImplementation(() => 0.01 + ++call * 1e-6);
});

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	localStorage.clear();
	sessionStorage.clear();
});

describe('useTypingContent', () => {
	it("gives the Practice text asked for in the page's language, asking nothing (11g)", async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'practice', id: 7 });
		expect(last()).toEqual({
			status: 'ready',
			segments: SEVENTH.segments.en,
			texts: [],
			next: { type: 'practice' },
		});

		await act(() => i18n.changeLanguage('fr'));

		expect(segmentsOf(last())).toBe(SEVENTH.segments.fr);
		expect(received).toHaveLength(0);
	});

	it('gives "not found" for a Practice number that is no text', () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'practice', id: 99 });

		expect(last()).toEqual({ status: 'notFound' });
		expect(received).toHaveLength(0);
	});

	it('gives "not found" for an id that can\'t be one, asking nothing', () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'notFound', kind: 'article' });

		expect(last()).toEqual({ status: 'notFound' });
		expect(received).toHaveLength(0);
	});

	it("loads the article in the page's language, then gives its text and credit", async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en).'
		);
		expect(last()).toMatchObject({
			texts: [{ id: ID, title: 'Cat Wins Election (en)' }],
		});
		const asked = new URL(received[0].url);
		expect(asked.pathname).toBe(`/api/articles/${ID}`);
		expect(asked.searchParams.get('lang')).toBe('en');
	});

	it('gives the same text at every render: a new one would start a new run', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last, rerender } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('ready'));
		const first = segmentsOf(last());

		rerender(<Probe request={{ type: 'article', ids: [ID], from: 1 }} />);

		expect(first).not.toBeNull();
		expect(segmentsOf(last())).toBe(first);
	});

	it('says loading for as long as the article is on its way', async () => {
		fakeServer({ status: 200, body: 'hold' });
		const { last } = renderProbe(ARTICLE);

		await act(async () => {});

		expect(last()).toEqual({ status: 'loading' });
	});

	it('gives "not found" when the backend has no such article', async () => {
		fakeServer({
			status: 404,
			body: { error: 'Article not found', code: 'ARTICLE_NOT_FOUND' },
		});
		const { last } = renderProbe(ARTICLE);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "not found" for a first article with no paragraphs: nothing to type', async () => {
		fakeServer({ status: 200, body: { ...articleIn('en'), paragraphs: [] } });
		const { last } = renderProbe(ARTICLE);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "failed" for any other failure, and its retry asks again', async () => {
		const received = fakeServer(
			{ status: 500, body: { error: 'Internal server error' } },
			{ status: 200, body: undefined }
		);
		const { last } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('failed'));

		const failed = last();
		act(() => {
			if (failed.status === 'failed') failed.retry();
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(received).toHaveLength(2);
	});

	it("loads the other language's text on a switch, never showing the old one meanwhile", async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE);
		await waitFor(() => expect(last().status).toBe('ready'));
		const before = seen.length;

		await act(() => i18n.changeLanguage('fr'));
		await waitFor(() => expect(textOf(last())).toContain('(fr)'));

		const meanwhile = seen.slice(before).map(textOf);
		expect(meanwhile.some((text) => text.includes('(en)'))).toBe(false);
		expect(meanwhile).toContain('loading');
	});

	it("takes the paragraphs the setting asks for, from the address's own (plan 11e)", async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(
			{ type: 'article', ids: [ID], from: 2 },
			{ paragraphs: 1 }
		);

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe('Second paragraph (en).');
	});

	it("says what comes next: the article's next paragraph, then random articles (11g-2)", async () => {
		fakeServer({ status: 200, body: undefined });
		const first = renderProbe(ARTICLE, { paragraphs: 1 });
		await waitFor(() => expect(first.last().status).toBe('ready'));
		expect(first.last()).toMatchObject({
			next: { type: 'article', ids: [ID], from: 2 },
		});
		first.unmount();

		const second = renderProbe(
			{ type: 'article', ids: [ID], from: 2 },
			{ paragraphs: 1 }
		);
		await waitFor(() => expect(second.last().status).toBe('ready'));
		expect(second.last()).toMatchObject({
			next: { type: 'article', ids: [], from: 1 },
		});
	});

	it('gives the whole article for 2 paragraphs, Next to random ones', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(ARTICLE, { paragraphs: 2 });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en).'
		);
		expect(last()).toMatchObject({
			next: { type: 'article', ids: [], from: 1 },
		});
	});

	it('gives a new text for a new count: a new run', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last, rerender } = renderProbe(ARTICLE, { paragraphs: 2 });
		await waitFor(() => expect(last().status).toBe('ready'));

		rerender(<Probe request={ARTICLE} paragraphs={1} />);

		expect(textOf(last())).toBe('First paragraph (en).');
	});
});

describe('useTypingContent, a run over several articles (plan 11g-2)', () => {
	it('goes on into the next article the address lists, crediting both', async () => {
		fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe(
			{ type: 'article', ids: [ID, SECOND], from: 1 },
			{ paragraphs: 3 }
		);

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en). | 7d1e one.'
		);
		expect(creditedIds(last())).toEqual([ID, SECOND]);
		expect(last()).toMatchObject({
			next: { type: 'article', ids: [SECOND], from: 2 },
		});
	});

	it('fills a run past the article with a random one: loading, then both in the address', async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last, address } = renderAddressProbe(`/?kind=article&id=${ID}`, 3);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(address()).toBe(`?kind=article&id=${ID},${SECOND}`);
		expect(textOf(last())).toBe(
			'First paragraph (en). | Second paragraph (en). | 7d1e one.'
		);
		expect(creditedIds(last())).toEqual([ID, SECOND]);
		// one by id, one random: the random one read from where it was put
		expect(received.map((r) => new URL(r.url).pathname)).toEqual([
			`/api/articles/${ID}`,
			'/api/articles/random',
		]);
	});

	it('types random articles alone for an address with none', async () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last, address } = renderAddressProbe('/?kind=article', 1);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));

		expect(address()).toBe(`?kind=article&id=${SECOND}`);
		expect(textOf(last())).toBe('7d1e one.');
		expect(received).toHaveLength(1);
	});

	it('gives "not found" when one article listed is not there', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			return url.pathname.endsWith(SECOND)
				? new Response(
						JSON.stringify({
							error: 'Article not found',
							code: 'ARTICLE_NOT_FOUND',
						}),
						{ status: 404, headers: { 'Content-Type': 'application/json' } }
					)
				: new Response(JSON.stringify(articleIn('en')), {
						status: 200,
						headers: { 'Content-Type': 'application/json' },
					});
		});
		const { last } = renderProbe(
			{ type: 'article', ids: [ID, SECOND], from: 1 },
			{ paragraphs: 3 }
		);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "failed" when the random articles fail, and its retry asks again', async () => {
		let randomCalls = 0;
		vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const json = (status: number, body: unknown) =>
				new Response(JSON.stringify(body), {
					status,
					headers: { 'Content-Type': 'application/json' },
				});
			if (url.pathname === '/api/articles/random') {
				randomCalls += 1;
				return randomCalls === 1
					? json(500, { error: 'Internal server error' })
					: json(200, { articles: [otherArticle(SECOND)] });
			}
			return json(200, articleIn('en'));
		});
		const { last } = renderAddressProbe('/?kind=article', 1);
		await waitFor(() => expect(last().status).toBe('failed'));

		const failed = last();
		act(() => {
			if (failed.status === 'failed') failed.retry();
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(randomCalls).toBe(2);
	});

	it('says no article matches a search with none at all (plan 11g-3b)', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ error: 'No matching article', code: 'NO_MATCH' }),
					{ status: 404, headers: { 'Content-Type': 'application/json' } }
				)
		);
		const { last } = renderAddressProbe('/?kind=article&q=zzzz', 1);

		await waitFor(() => expect(last()).toEqual({ status: 'noMatch' }));
	});

	it('says not found, not no match, with no search and no article at all', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ error: 'No matching article', code: 'NO_MATCH' }),
					{ status: 404, headers: { 'Content-Type': 'application/json' } }
				)
		);
		const { last } = renderAddressProbe('/?kind=article', 1);

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});
});

describe('useTypingContent, a Practice search with no match (plan 11g-3b)', () => {
	it('says no Practice text matches, asking nothing', () => {
		const received = fakeServer({ status: 200, body: undefined });
		const { last } = renderProbe({ type: 'noMatch', kind: 'practice' });

		expect(last()).toEqual({ status: 'noMatch' });
		expect(received).toHaveLength(0);
	});
});

// Quotes (plan 12.5b): an original line by a made-up author (plan §5.4)

const QUOTE = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

/** The quote as the backend sends it. */
const QUOTE_DTO: QuoteDTO = {
	_id: QUOTE,
	text: 'The cat on the third floor keeps its own hours.',
	author: 'Mara Quill',
	work_title: 'Notes from the Third Floor',
	year: 1911,
	lang: 'en',
	tags: [],
	length: 'short',
};

/**
 * Replaces fetch for the quote routes: the quote by its id gives each
 * answer in turn (the last again after that), the random route that quote.
 *
 * @param answers - The quote route's answers (`'hold'`: never answers).
 * @returns Every request.
 */
function fakeQuoteServer(
	...answers: ({ status: number; body: unknown } | 'hold')[]
): Request[] {
	const received: Request[] = [];
	let asked = 0;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const url = new URL(request.url);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		if (url.pathname.endsWith('/random')) {
			return json(200, { quotes: [QUOTE_DTO] });
		}
		asked += 1;
		const answer = answers[Math.min(asked, answers.length) - 1];
		if (answer === 'hold') return new Promise<Response>(() => {});
		return json(answer.status, answer.body);
	});
	return received;
}

const QUOTE_FOUND = { status: 200, body: QUOTE_DTO };

describe('useTypingContent, a quote (plan 12.5b)', () => {
	it('loads the quote by its id, then gives its text, its credit and Next to another', async () => {
		fakeQuoteServer(QUOTE_FOUND);
		const { last } = renderProbe({ type: 'quote', id: QUOTE });
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(textOf(last())).toBe(QUOTE_DTO.text);
		expect(creditedIds(last())).toEqual([QUOTE]);
		const ready = last();
		expect(ready.status === 'ready' && ready.texts[0].attribution).toEqual({
			type: 'work',
			author: 'Mara Quill',
			workTitle: 'Notes from the Third Floor',
			year: 1911,
		});
		expect(ready.status === 'ready' && ready.next).toEqual({ type: 'quote' });
	});

	it('keeps the quote through a language switch: one language only (owner, 12.5b: 1a)', async () => {
		const received = fakeQuoteServer(QUOTE_FOUND);
		const { last } = renderProbe({ type: 'quote', id: QUOTE });
		await waitFor(() => expect(last().status).toBe('ready'));
		const segments = segmentsOf(last());

		await act(() => i18n.changeLanguage('fr'));

		// the same text, the same array: the run isn't started again
		expect(segmentsOf(last())).toBe(segments);
		expect(received).toHaveLength(1);
	});

	it('gives "not found" when the backend has no such quote', async () => {
		fakeQuoteServer({
			status: 404,
			body: { error: 'Quote not found', code: 'QUOTE_NOT_FOUND' },
		});
		const { last } = renderProbe({ type: 'quote', id: QUOTE });

		await waitFor(() => expect(last()).toEqual({ status: 'notFound' }));
	});

	it('gives "failed" for any other failure, and its retry asks again', async () => {
		const received = fakeQuoteServer(
			{ status: 500, body: { error: 'Boom', code: 'INTERNAL_ERROR' } },
			QUOTE_FOUND
		);
		const { last } = renderProbe({ type: 'quote', id: QUOTE });
		await waitFor(() => expect(last().status).toBe('failed'));

		const failed = last();
		await act(async () => {
			if (failed.status === 'failed') failed.retry();
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(received).toHaveLength(2);
	});

	it('loads a random quote for an address with none, then types it from the address', async () => {
		fakeQuoteServer(QUOTE_FOUND);
		const { last, address } = renderAddressProbe('/?kind=quote', 1);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(address()).toBe(`?kind=quote&id=${QUOTE}`));
		await waitFor(() => expect(textOf(last())).toBe(QUOTE_DTO.text));
	});

	it('says no quote matches a search with none, and not found with no search', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ error: 'No matching text', code: 'NO_MATCH' }),
					{ status: 404, headers: { 'Content-Type': 'application/json' } }
				)
		);
		const searched = renderAddressProbe('/?kind=quote&q=zzzz', 1);
		await waitFor(() => expect(searched.last()).toEqual({ status: 'noMatch' }));
		searched.unmount();

		const none = renderAddressProbe('/?kind=quote', 1);
		await waitFor(() => expect(none.last()).toEqual({ status: 'notFound' }));
	});

	it('gives "not found" for an id no quote can have, asking nothing', () => {
		const received = fakeQuoteServer(QUOTE_FOUND);
		const { last } = renderProbe({ type: 'notFound', kind: 'quote' });

		expect(last()).toEqual({ status: 'notFound' });
		expect(received).toHaveLength(0);
	});
});
