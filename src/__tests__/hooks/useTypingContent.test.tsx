import { act, screen, waitFor } from '@testing-library/react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { DRILL_LESSONS } from '@/constants/drillLessons';
import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { type TypingContent, useTypingContent } from '@/hooks/useTypingContent';
import i18n from '@/i18n/config';
import type { LengthChoice, ParagraphCount } from '@/types/localStorageTypes';
import type { ArticleDetailDTO } from '@/types/articleDto';
import type { DrillDTO } from '@/types/drillDto';
import type { PassageDetailDTO } from '@/types/passageDto';
import type { QuoteDTO } from '@/types/quoteDto';
import {
	drillText,
	growTimedDrill,
	timedDrillText,
} from '@/utils/typing/drills';
import { applyEvent, createRun } from '@/utils/typing/engine';
import {
	practiceWordsText,
	timedPracticeText,
} from '@/utils/typing/practiceRun';
import { prepareText } from '@/utils/typing/prepareText';
import {
	type ChosenRequest,
	type DrillChunks,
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
	/** The address's search; none unless a test says. */
	search?: string | null;
	/** The length chosen for quotes and passages; Any unless a test says. */
	lengthBand?: LengthChoice;
}

/**
 * Calls the hook and keeps what it gives, render by render.
 *
 * @param props - What the address asks for, and the hook's options.
 * @returns Nothing on screen.
 */
function Probe({
	request,
	paragraphs = 2,
	search = null,
	lengthBand = 'any',
}: ProbeProps) {
	seen.push(useTypingContent(request, { paragraphs, search, lengthBand }));
	return null;
}

/**
 * Calls the hook on the address's request, as the home page does: the
 * fill writes the articles it got into the address, and the request
 * follows (a probe given a fixed request would ask again for ever).
 *
 * @param props.paragraphs - Paragraphs a run takes.
 * @param props.lengthBand - The length chosen for quotes and passages.
 * @returns The address's query.
 */
function AddressProbe({
	paragraphs,
	lengthBand,
}: {
	paragraphs: ParagraphCount;
	lengthBand: LengthChoice;
}) {
	const [params] = useSearchParams();
	const request = readTextRequest(params);
	// a Practice text to pick, or a lesson to choose, isn't this file's: the
	// first, here, a lesson as written
	const chosen: ChosenRequest =
		request.type === 'practice'
			? { type: 'practice', id: request.id ?? 1 }
			: request.type === 'drill'
				? { type: 'drill', id: request.id ?? '1', test: null }
				: request;
	seen.push(
		useTypingContent(chosen, {
			paragraphs,
			search: readSearch(params),
			lengthBand,
		})
	);
	return <span data-testid="address">{useLocation().search}</span>;
}

/**
 * Renders the address probe.
 *
 * @param route - The page's address.
 * @param paragraphs - Paragraphs a run takes.
 * @param lengthBand - The length chosen for quotes and passages (Any).
 * @returns What it got last, the address, and Testing Library's result.
 */
function renderAddressProbe(
	route: string,
	paragraphs: ParagraphCount,
	lengthBand: LengthChoice = 'any'
) {
	seen = [];
	const result = renderWithProviders(
		<AddressProbe paragraphs={paragraphs} lengthBand={lengthBand} />,
		{ route }
	);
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
 * @param options - The paragraphs a run takes, the search and the length.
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

describe('useTypingContent, a Practice test (owner, 12.13e)', () => {
	const WORDS = { type: 'words', count: 25 } as const;
	const TIME = { type: 'time', seconds: 30 } as const;

	it('gives the first 25 words of the texts from 7 on, one line, Next a new text of 25 words', () => {
		const { last } = renderProbe({ type: 'practice', id: 7, length: WORDS });

		expect(last()).toEqual({
			status: 'ready',
			segments: [{ text: practiceWordsText(7, 'en', 25), breakAfter: 'end' }],
			texts: [],
			next: { type: 'practice', length: WORDS },
		});
	});

	it('gives a timed test: the texts from 7 on, its time limit, and how it grows', () => {
		const { last } = renderProbe({ type: 'practice', id: 7, length: TIME });

		const ready = last();
		expect(textOf(ready)).toBe(timedPracticeText(7, 'en'));
		expect(ready.status === 'ready' && ready.timeLimitMs).toBe(30_000);
		expect(ready.status === 'ready' && typeof ready.grow).toBe('function');
		expect(nextOf(ready)).toEqual({ type: 'practice', length: TIME });
	});

	it('keeps one array while the text stays, a new one in another language', async () => {
		const { last, rerender } = renderProbe({
			type: 'practice',
			id: 7,
			length: WORDS,
		});
		const first = segmentsOf(last());

		rerender(<Probe request={{ type: 'practice', id: 7, length: WORDS }} />);
		expect(segmentsOf(last())).toBe(first);

		await act(() => i18n.changeLanguage('fr'));
		expect(textOf(last())).toBe(practiceWordsText(7, 'fr', 25));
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

// Prose and Poems (plan 12.5c): original lines by made-up authors (plan
// §5.4). A prose work of two passages, and a poem of two stanzas.

const PROSE_WORK = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b';
const PROSE_FIRST = 'a7b8c9d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d';
const PROSE_SECOND = 'b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e';
const POEM = 'c9d0e1f2-a3b4-4c5d-8e6f-7a8b9c0d1e2f';

/**
 * A passage as the backend sends it.
 *
 * @param id - Its id.
 * @param fields - What sets it apart: its work, place and text.
 * @returns The passage.
 */
const passageDto = (
	id: string,
	fields: Pick<
		PassageDetailDTO,
		'work_id' | 'work_title' | 'author' | 'form' | 'position' | 'paragraphs'
	> &
		Partial<PassageDetailDTO>
): PassageDetailDTO => ({
	_id: id,
	lang: 'en',
	length: 'short',
	...fields,
});

/** The library the fake backend serves. */
const LIBRARY = [
	passageDto(PROSE_FIRST, {
		work_id: PROSE_WORK,
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		position: 1,
		paragraphs: [
			'The cat on the third floor wakes before the kettle.',
			'Nobody has ever seen it sleep.',
		],
		year: 1911,
	}),
	passageDto(PROSE_SECOND, {
		work_id: PROSE_WORK,
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		position: 2,
		paragraphs: ['By noon the cat has claimed the sunny stair.'],
		year: 1911,
	}),
	passageDto(POEM, {
		work_id: 'd0e1f2a3-b4c5-4d6e-9f7a-8b9c0d1e2f3a',
		work_title: 'Small Hours',
		author: 'Jules Arden',
		form: 'poem',
		title: 'The Kettle',
		position: 1,
		paragraphs: [
			'The kettle sings at six,\nThe cat replies.',
			'And no one asks\nWhich one began.',
		],
		year: 1908,
	}),
];

/**
 * Replaces fetch for the library's routes, as the backend answers: a
 * passage by its id (after each of `failures` first), 404
 * `PASSAGE_NOT_FOUND` for another; a work's list, by position, the page
 * asked; the random route the poem or the first prose passage, by the form
 * asked.
 *
 * @param failures - The answers by id before the real ones.
 * @returns Every request.
 */
function fakeLibraryServer(
	...failures: { status: number; body: unknown }[]
): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const url = new URL(request.url);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		if (url.pathname === '/api/typing/passages/random') {
			const form = url.searchParams.get('form');
			return json(200, {
				passages: [LIBRARY.find((passage) => passage.form === form)],
			});
		}
		if (url.pathname === '/api/typing/passages') {
			const page = Number(url.searchParams.get('page'));
			const limit = Number(url.searchParams.get('limit'));
			const work = LIBRARY.filter(
				({ work_id }) => work_id === url.searchParams.get('workId')
			).sort((a, b) => a.position - b.position);
			return json(200, {
				passages: work
					.slice((page - 1) * limit, page * limit)
					.map(({ paragraphs, ...info }) => ({
						...info,
						excerpt: paragraphs[0],
					})),
				count: work.length,
			});
		}
		const failure = failures.shift();
		if (failure) return json(failure.status, failure.body);
		const passage = LIBRARY.find(
			({ _id }) => _id === url.pathname.split('/').pop()
		);
		return passage
			? json(200, passage)
			: json(404, { error: 'Passage not found', code: 'PASSAGE_NOT_FOUND' });
	});
	return received;
}

/** The requests for a work's list. */
const listRequests = (received: Request[]) =>
	received
		.map(({ url }) => new URL(url))
		.filter(({ pathname }) => pathname === '/api/typing/passages');

/** The requests for a passage by its id. */
const byIdRequests = (received: Request[]) =>
	received.filter(({ url }) =>
		/\/api\/typing\/passages\/[0-9a-f-]{36}$/.test(new URL(url).pathname)
	);

/** A ready result's Next, or `null`. */
const nextOf = (content: TypingContent) =>
	content.status === 'ready' ? content.next : null;

describe('useTypingContent, Prose and Poems (plan 12.5c)', () => {
	it('loads a poem by its id, line by line, credited, under its kind', async () => {
		fakeLibraryServer();
		const { last } = renderProbe({ type: 'poem', id: POEM });
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(last().status).toBe('ready'));
		const ready = last();
		// each line its own segment, a stanza's last line a paragraph's end
		expect(
			ready.status === 'ready' &&
				ready.segments.map(({ breakAfter }) => breakAfter)
		).toEqual(['line', 'paragraph', 'line', 'end']);
		expect(ready.status === 'ready' && ready.texts[0]).toMatchObject({
			id: POEM,
			kind: 'poem',
			attribution: {
				type: 'work',
				author: 'Jules Arden',
				passageTitle: 'The Kettle',
				workTitle: 'Small Hours',
				year: 1908,
			},
		});
	});

	it('gives "not found" for a passage of the other kind, or none such', async () => {
		fakeLibraryServer();
		const poemAsProse = renderProbe({ type: 'prose', id: POEM });
		await waitFor(() =>
			expect(poemAsProse.last()).toEqual({ status: 'notFound' })
		);
		poemAsProse.unmount();

		const unknown = renderProbe({ type: 'poem', id: QUOTE });
		await waitFor(() => expect(unknown.last()).toEqual({ status: 'notFound' }));
	});

	it('gives "failed" for any other failure, and its retry asks again', async () => {
		const received = fakeLibraryServer({
			status: 500,
			body: { error: 'Boom', code: 'INTERNAL_ERROR' },
		});
		const { last } = renderProbe({ type: 'poem', id: POEM });
		await waitFor(() => expect(last().status).toBe('failed'));

		const failed = last();
		await act(async () => {
			if (failed.status === 'failed') failed.retry();
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(byIdRequests(received)).toHaveLength(2);
	});

	it("goes Next to the work's next passage, asked in the work's language (owner, 12.5c: 2a)", async () => {
		await i18n.changeLanguage('fr');
		const received = fakeLibraryServer();
		const { last } = renderProbe({ type: 'prose', id: PROSE_FIRST });

		await waitFor(() =>
			expect(nextOf(last())).toEqual({ type: 'prose', id: PROSE_SECOND })
		);
		// the page holding the next position, of this work, in its language
		const [list] = listRequests(received);
		expect(Object.fromEntries(list.searchParams)).toEqual({
			page: '1',
			limit: '50',
			lang: 'en',
			workId: PROSE_WORK,
		});
	});

	it("goes Next to a random passage of its kind after the work's last", async () => {
		const received = fakeLibraryServer();
		const { last } = renderProbe({ type: 'prose', id: PROSE_SECOND });

		await waitFor(() => expect(listRequests(received)).toHaveLength(1));
		await waitFor(() => expect(last().status).toBe('ready'));
		await act(async () => {});
		expect(nextOf(last())).toEqual({ type: 'prose', id: null });
	});

	it("goes Next to another match with a search, asking for no work's list", async () => {
		const received = fakeLibraryServer();
		const { last } = renderProbe(
			{ type: 'prose', id: PROSE_FIRST },
			{ search: 'cat' }
		);

		await waitFor(() => expect(last().status).toBe('ready'));
		await act(async () => {});
		expect(nextOf(last())).toEqual({ type: 'prose', id: null });
		expect(listRequests(received)).toHaveLength(0);
	});

	it('keeps the passage through a language switch, Next with it (as a quote: 12.5b, 1a)', async () => {
		const received = fakeLibraryServer();
		const { last } = renderProbe({ type: 'prose', id: PROSE_FIRST });
		await waitFor(() =>
			expect(nextOf(last())).toEqual({ type: 'prose', id: PROSE_SECOND })
		);
		const segments = segmentsOf(last());

		await act(() => i18n.changeLanguage('fr'));

		// the same text, the same array: the run isn't started again
		expect(segmentsOf(last())).toBe(segments);
		expect(nextOf(last())).toEqual({ type: 'prose', id: PROSE_SECOND });
		expect(byIdRequests(received)).toHaveLength(1);
		expect(listRequests(received)).toHaveLength(1);
	});

	it('loads a random poem for an address with none, then types it from the address', async () => {
		fakeLibraryServer();
		const { last, address } = renderAddressProbe('/?kind=poem', 1);
		expect(last()).toEqual({ status: 'loading' });

		await waitFor(() => expect(address()).toBe(`?kind=poem&id=${POEM}`));
		await waitFor(() => expect(last().status).toBe('ready'));
		expect(creditedIds(last())).toEqual([POEM]);
	});

	it('says no passage matches a search with none, and not found with no search', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ error: 'No matching text', code: 'NO_MATCH' }),
					{ status: 404, headers: { 'Content-Type': 'application/json' } }
				)
		);
		const searched = renderAddressProbe('/?kind=prose&q=zzzz', 1);
		await waitFor(() => expect(searched.last()).toEqual({ status: 'noMatch' }));
		searched.unmount();

		const none = renderAddressProbe('/?kind=poem', 1);
		await waitFor(() => expect(none.last()).toEqual({ status: 'notFound' }));
	});
});

describe('useTypingContent, a length chosen (plan 12.5d)', () => {
	it('asks for a random quote or passage of that length, the one by id typed as it is (owner, 12.5d: 2b)', async () => {
		const received = fakeQuoteServer(QUOTE_FOUND);
		const random = renderAddressProbe('/?kind=quote', 1, 'short');
		await waitFor(() =>
			expect(random.address()).toBe(`?kind=quote&id=${QUOTE}`)
		);
		const asked = received
			.map(({ url }) => new URL(url))
			.find(({ pathname }) => pathname.endsWith('/random'))!;
		expect(asked.searchParams.get('length')).toBe('short');
		random.unmount();

		// a quote the address names: typed whatever its length
		const named = renderProbe(
			{ type: 'quote', id: QUOTE },
			{ lengthBand: 'long' }
		);
		await waitFor(() => expect(named.last().status).toBe('ready'));
	});

	it('says none is of that length with no search, and no match with one (owner, 12.5d: 3a)', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			async () =>
				new Response(
					JSON.stringify({ error: 'No matching text', code: 'NO_MATCH' }),
					{ status: 404, headers: { 'Content-Type': 'application/json' } }
				)
		);
		const none = renderAddressProbe('/?kind=poem', 1, 'long');
		await waitFor(() => expect(none.last()).toEqual({ status: 'noLength' }));
		none.unmount();

		const searched = renderAddressProbe('/?kind=poem&q=zzzz', 1, 'long');
		await waitFor(() => expect(searched.last()).toEqual({ status: 'noMatch' }));
	});

	it("goes Next to a random passage of that length, asking for no work's list", async () => {
		const received = fakeLibraryServer();
		const { last } = renderProbe(
			{ type: 'prose', id: PROSE_FIRST },
			{ lengthBand: 'short' }
		);

		await waitFor(() => expect(last().status).toBe('ready'));
		await act(async () => {});
		expect(nextOf(last())).toEqual({ type: 'prose', id: null });
		expect(listRequests(received)).toHaveLength(0);
	});
});

/** The backend's two lessons (plan 12.5e), in its order. */
const DRILLS: DrillDTO[] = [
	{
		_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
		title: 'Round brackets',
		keys: 'asdfjkl;()',
		new_keys: '()',
		paragraphs: ['(a) (s) (df) (jk)', 'a(s) d(f) (l;)'],
	},
	{
		_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
		title: 'Plus and equals',
		keys: 'asdfjkl;+=',
		new_keys: '+=',
		paragraphs: ['a+s d=f j+k'],
	},
];

/**
 * Replaces fetch with the backend's drills route: its two lessons, a
 * failure, or no answer yet.
 *
 * @param answer - `'ok'`, `'fail'` (a 500) or `'hold'` (never answers).
 * @returns The requests, in order.
 */
function fakeDrillServer(answer: 'ok' | 'fail' | 'hold' = 'ok'): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		if (answer === 'hold') return new Promise<Response>(() => {});
		return new Response(
			JSON.stringify(
				answer === 'ok'
					? {
							drills: DRILLS.map((lesson, index) => ({
								...lesson,
								position: index + 1,
							})),
						}
					: { error: 'Server error', code: 'INTERNAL_ERROR' }
			),
			{
				status: answer === 'ok' ? 200 : 500,
				headers: { 'Content-Type': 'application/json' },
			}
		);
	});
	return received;
}

/**
 * A lesson's request, as written (no random test).
 *
 * @param id - The lesson's id.
 * @returns The request.
 */
const lesson = (id: string): ChosenRequest => ({
	type: 'drill',
	id,
	test: null,
});

describe('useTypingContent, a drill lesson (plan 12.5e)', () => {
	it('types a built-in lesson as written: one line, its paragraphs a space apart (owner, 12.13c-3), no credit, Next the next lesson', async () => {
		fakeDrillServer();
		const { last } = renderProbe(lesson('7'));

		await waitFor(() => expect(last().status).toBe('ready'));
		const ready = last();
		expect(textOf(ready)).toBe(DRILL_LESSONS[6].paragraphs.join(' '));
		expect(
			ready.status === 'ready' &&
				ready.segments.map(({ breakAfter }) => breakAfter)
		).toEqual(['end']);
		expect(creditedIds(ready)).toEqual([]);
		expect(nextOf(ready)).toEqual({ type: 'drill', id: '8', test: null });
	});

	it("types a built-in lesson without waiting for the backend's list", async () => {
		fakeDrillServer('hold');
		const { last } = renderProbe(lesson('1'));

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(textOf(last())).toBe(DRILL_LESSONS[0].paragraphs.join(' '));
	});

	it('types a backend lesson once its list comes, by its id, Next the one after it', async () => {
		fakeDrillServer();
		const { last } = renderProbe(lesson(DRILLS[0]._id));

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(textOf(last())).toBe(DRILLS[0].paragraphs.join(' '));
		expect(nextOf(last())).toEqual({
			type: 'drill',
			id: DRILLS[1]._id,
			test: null,
		});
	});

	it("goes Next from lesson 20 to the backend's first, and after the last back to lesson 1 (owner, 12.5e: 4a)", async () => {
		fakeDrillServer();
		const twentieth = renderProbe(lesson('20'));
		await waitFor(() =>
			expect(nextOf(twentieth.last())).toEqual({
				type: 'drill',
				id: DRILLS[0]._id,
				test: null,
			})
		);
		twentieth.unmount();

		const lastOne = renderProbe(lesson(DRILLS[1]._id));
		await waitFor(() => expect(lastOne.last().status).toBe('ready'));
		expect(nextOf(lastOne.last())).toEqual({
			type: 'drill',
			id: '1',
			test: null,
		});
	});

	it("knows no Next after lesson 20 while the backend's list is on its way, and lesson 1 once it has failed", async () => {
		fakeDrillServer('hold');
		const held = renderProbe(lesson('20'));
		await waitFor(() => expect(held.last().status).toBe('ready'));
		expect(nextOf(held.last())).toEqual({
			type: 'drill',
			id: null,
			test: null,
		});
		held.unmount();

		vi.restoreAllMocks();
		fakeDrillServer('fail');
		const failed = renderProbe(lesson('20'));
		await waitFor(() =>
			expect(nextOf(failed.last())).toEqual({
				type: 'drill',
				id: '1',
				test: null,
			})
		);
	});

	it("says a backend lesson is loading, then failed with its retry, while the backend's list does", async () => {
		fakeDrillServer('hold');
		const held = renderProbe(lesson(DRILLS[0]._id));
		await act(async () => {});
		expect(held.last()).toEqual({ status: 'loading' });
		held.unmount();

		vi.restoreAllMocks();
		const received = fakeDrillServer('fail');
		const failed = renderProbe(lesson(DRILLS[0]._id));
		await waitFor(() => expect(failed.last().status).toBe('failed'));
		const content = failed.last();
		vi.restoreAllMocks();
		fakeDrillServer();
		act(() => {
			if (content.status === 'failed') content.retry();
		});
		await waitFor(() => expect(failed.last().status).toBe('ready'));
		expect(received).toHaveLength(1);
	});

	it('gives "not found" for a lesson no list has: a number past the twenty, an id the backend has not', async () => {
		fakeDrillServer();
		const number = renderProbe(lesson('21'));
		await waitFor(() => expect(number.last()).toEqual({ status: 'notFound' }));
		number.unmount();

		const unknown = renderProbe(lesson(ID));
		await waitFor(() => expect(unknown.last()).toEqual({ status: 'notFound' }));
	});

	it('keeps the lesson and its run through a language switch: the same text, the same array', async () => {
		fakeDrillServer();
		const builtIn = renderProbe(lesson('7'));
		await waitFor(() => expect(builtIn.last().status).toBe('ready'));
		const segments = segmentsOf(builtIn.last());
		await act(() => i18n.changeLanguage('fr'));
		expect(segmentsOf(builtIn.last())).toBe(segments);
		builtIn.unmount();
		await act(() => i18n.changeLanguage('en'));

		// the backend's: its list asked again, for the titles, the text the same
		const received = fakeDrillServer();
		const backend = renderProbe(lesson(DRILLS[0]._id));
		await waitFor(() => expect(backend.last().status).toBe('ready'));
		const backendSegments = segmentsOf(backend.last());
		await act(() => i18n.changeLanguage('fr'));
		await waitFor(() => expect(received.length).toBeGreaterThan(1));
		await act(async () => {});
		expect(segmentsOf(backend.last())).toBe(backendSegments);
	});

	it('types a timed test: its opening text, its limit, a way to grow, Next a new one of the lesson (owner, 12.5g)', async () => {
		fakeDrillServer();
		const { last } = renderProbe({
			type: 'drill',
			id: '7',
			test: { length: { type: 'time', seconds: 30 }, seed: 5 },
		});

		await waitFor(() => expect(last().status).toBe('ready'));
		const ready = last();
		if (ready.status !== 'ready') throw new Error('not ready');
		expect(ready.segments).toEqual([
			{ text: timedDrillText(DRILL_LESSONS[6], 5), breakAfter: 'end' },
		]);
		expect(ready.timeLimitMs).toBe(30_000);
		expect(nextOf(ready)).toEqual({
			type: 'drill',
			id: '7',
			test: { length: { type: 'time', seconds: 30 }, seed: null },
		});
		// it grows as the seed's test does, once near its end
		const prepared = prepareText(ready.segments, 'relaxed');
		const near = applyEvent(
			createRun(prepared, {
				errorMode: 'lenient',
				typography: 'relaxed',
				lineBreaks: 'enter',
				timeLimitMs: 30_000,
			}),
			{
				type: 'insert',
				text: 'x'.repeat(prepared.graphemes.length - 100),
				t: 0,
			}
		);
		const grown = ready.grow!(near);
		expect(grown).toEqual(growTimedDrill(near, DRILL_LESSONS[6], 5));
		expect(grown.prepared.graphemes.length).toBeGreaterThan(
			prepared.graphemes.length
		);
	});

	it('gives no limit and no growth for a test of chunks or the lesson as written', async () => {
		fakeDrillServer();
		const chunks = renderProbe({
			type: 'drill',
			id: '7',
			test: { length: { type: 'chunks', count: 10 }, seed: 5 },
		});
		await waitFor(() => expect(chunks.last().status).toBe('ready'));
		expect(chunks.last()).not.toHaveProperty('timeLimitMs');
		expect(chunks.last()).not.toHaveProperty('grow');
		chunks.unmount();

		const written = renderProbe(lesson('7'));
		await waitFor(() => expect(written.last().status).toBe('ready'));
		expect(written.last()).not.toHaveProperty('timeLimitMs');
	});
});

/**
 * A random test's request (plan 12.5f): so many chunks of a lesson, from a
 * seed.
 *
 * @param id - The lesson's id.
 * @param count - Its chunks.
 * @param seed - Its seed.
 * @returns The request.
 */
const randomTest = (
	id: string,
	count: DrillChunks,
	seed: number
): ChosenRequest => ({
	type: 'drill',
	id,
	test: { length: { type: 'chunks', count }, seed },
});

describe('useTypingContent, a random test of chunks (plan 12.5f)', () => {
	it("types the seed's test of the lesson's keys: so many chunks on one line, no credit", async () => {
		fakeDrillServer();
		const { last } = renderProbe(randomTest('7', 25, 482193));

		await waitFor(() => expect(last().status).toBe('ready'));
		const ready = last();
		const text = drillText(DRILL_LESSONS[6], 482193, 25);
		expect(text.split(' ')).toHaveLength(25);
		expect(ready.status === 'ready' && ready.segments).toEqual([
			{ text, breakAfter: 'end' },
		]);
		expect(creditedIds(ready)).toEqual([]);
	});

	it("types a backend lesson's test the same way, once its list comes", async () => {
		fakeDrillServer();
		const { last } = renderProbe(randomTest(DRILLS[0]._id, 10, 7));

		await waitFor(() => expect(last().status).toBe('ready'));
		expect(textOf(last())).toBe(
			drillText({ keys: DRILLS[0].keys, newKeys: DRILLS[0].new_keys }, 7, 10)
		);
	});

	it('goes Next to a new test of the same lesson, its length kept, its seed to pick (owner, 12.5f: 2a)', async () => {
		fakeDrillServer();
		const { last } = renderProbe(randomTest('20', 50, 3));

		await waitFor(() => expect(last().status).toBe('ready'));
		await act(async () => {});
		// lesson 20 is the twenty's last: the same lesson still, not the next
		expect(nextOf(last())).toEqual({
			type: 'drill',
			id: '20',
			test: { length: { type: 'chunks', count: 50 }, seed: null },
		});
	});

	it('keeps the test and its run through a language switch: the same text, the same array', async () => {
		const received = fakeDrillServer();
		const { last } = renderProbe(randomTest(DRILLS[0]._id, 25, 9));
		await waitFor(() => expect(last().status).toBe('ready'));
		const segments = segmentsOf(last());

		await act(() => i18n.changeLanguage('fr'));
		await waitFor(() => expect(received.length).toBeGreaterThan(1));
		await act(async () => {});

		expect(segmentsOf(last())).toBe(segments);
	});

	it('gives another test for another seed, and the same for the same', async () => {
		fakeDrillServer();
		const first = renderProbe(randomTest('7', 10, 1));
		await waitFor(() => expect(first.last().status).toBe('ready'));
		const one = textOf(first.last());
		first.unmount();

		const again = renderProbe(randomTest('7', 10, 1));
		await waitFor(() => expect(again.last().status).toBe('ready'));
		expect(textOf(again.last())).toBe(one);
		again.unmount();

		const other = renderProbe(randomTest('7', 10, 2));
		await waitFor(() => expect(other.last().status).toBe('ready'));
		expect(textOf(other.last())).not.toBe(one);
	});
});
