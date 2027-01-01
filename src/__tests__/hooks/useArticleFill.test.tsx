import { act, screen, waitFor } from '@testing-library/react';
import {
	useLocation,
	useNavigationType,
	useSearchParams,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useArticleFill } from '@/hooks/useArticleFill';
import { useLanguage } from '@/hooks/useLanguage';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import type { ArticleDetailDTO } from '@/types/articleDto';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import { readSearch, readTextRequest } from '@/utils/typing/typingQuery';

const A = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
const B = '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6';
const C = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';
const D = 'c3d4e5f6-a7b8-4c9d-8e0f-2a3b4c5d6e7f';
const SEEN = [
	'd4e5f6a7-b8c9-4d0e-8f1a-3b4c5d6e7f80',
	'e5f6a7b8-c9d0-4e1f-8a2b-4c5d6e7f8091',
];

/**
 * An article as the backend sends it, with two paragraphs (as every
 * published one has).
 *
 * @param id - Its id.
 * @param paragraphs - How many paragraphs (two by default).
 * @returns The article.
 */
const articleDto = (id: string, paragraphs = 2): ArticleDetailDTO => ({
	_id: id,
	title: `Article ${id.slice(0, 4)}`,
	summary: '',
	date_published: '2026-03-27T10:00:00.000Z',
	main_category: 'politics',
	sub_category: [],
	paragraphs: Array.from({ length: paragraphs }, (_, i) => `${id} ${i + 1}.`),
});

/** An answer of the random route: its status and body. */
type Answer = { status: number; body: unknown } | 'hold';

/** The random route's answer with these articles. */
const some = (...ids: string[]): Answer => ({
	status: 200,
	body: { articles: ids.map((id) => articleDto(id)) },
});

/** The random route's "none left". */
const NONE_LEFT: Answer = {
	status: 404,
	body: { error: 'No matching article', code: 'NO_MATCH' },
};

/**
 * Replaces fetch: the random route gives each answer in turn (the last
 * again after that); any article by its id is that article.
 *
 * @param answers - The random route's answers.
 * @returns The random route's requests, and every request's path.
 */
function fakeServer(...answers: Answer[]) {
	const random: URL[] = [];
	const paths: string[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		paths.push(url.pathname);
		let status = 200;
		let body: unknown;
		if (url.pathname === '/api/articles/random') {
			random.push(url);
			const answer = answers[Math.min(random.length, answers.length) - 1];
			if (answer === 'hold') return new Promise<Response>(() => {});
			({ status, body } = answer);
		} else {
			body = articleDto(url.pathname.split('/').pop()!);
		}
		return new Response(JSON.stringify(body), {
			status,
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return { random, paths };
}

/**
 * Reads one article by id, as the page does, and shows its title.
 *
 * @param props.id - The article's id.
 * @returns Its title, once there.
 */
function Reader({ id }: { id: string }) {
	const { currentData } = useGetArticleDetailQuery({ id, lang: useLanguage() });
	return <span data-testid={`title-${id}`}>{currentData?.title ?? ''}</span>;
}

interface ProbeProps {
	/** The paragraphs the run takes (the setting). */
	count: number;
}

/**
 * Calls the hook as the content does, for the address's articles, each
 * giving two paragraphs from the first: what they can't give is missing.
 * Shows the fill's state, the address and how it last changed, and reads
 * each listed article by id.
 *
 * @param props.count - The paragraphs the run takes.
 * @returns The three, and the readers.
 */
function Probe({ count }: ProbeProps) {
	const [params] = useSearchParams();
	const location = useLocation();
	const navigationType = useNavigationType();
	const request = readTextRequest(params);
	const ids = request.type === 'article' ? request.ids : [];
	const given = Math.min(count, ids.length * 2);
	const fill = useArticleFill({
		ids,
		from: 1,
		missing: count - given,
		taken: ids.slice(0, Math.ceil(given / 2)),
		search: readSearch(params),
	});
	return (
		<>
			<span data-testid="fill">{fill.status}</span>
			<span data-testid="address">{location.search}</span>
			<span data-testid="how">
				{navigationType}
				{isInPageNavigation(location.state) ? ', in the page' : ''}
			</span>
			{fill.status === 'failed' && (
				<button type="button" onClick={fill.retry}>
					Retry
				</button>
			)}
			{ids.map((id) => (
				<Reader key={id} id={id} />
			))}
		</>
	);
}

/** The fill's state. */
const fillState = () => screen.getByTestId('fill').textContent;

/** The address's query. */
const address = () => screen.getByTestId('address').textContent;

/**
 * Renders the probe at an address.
 *
 * @param route - The page's address.
 * @param count - The paragraphs a run takes.
 * @param strict - Under Strict Mode.
 * @returns Testing Library's result.
 */
const renderAt = (route: string, count: number, strict = false) =>
	renderWithProviders(<Probe count={count} />, {
		route,
		reactStrictMode: strict,
	});

beforeEach(() => {
	// a new number at each call, as React Router makes each entry's key
	let call = 0;
	vi.spyOn(Math, 'random').mockImplementation(() => 0.01 + ++call * 1e-6);
});

afterEach(() => {
	vi.restoreAllMocks();
	sessionStorage.clear();
});

describe('useArticleFill (plan 11g-2)', () => {
	it("asks for random articles for an address with none, in the page's language", async () => {
		const { random } = fakeServer(some(B, C));
		renderAt('/?kind=article', 3);
		expect(fillState()).toBe('filling');

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('count')).toBe('3');
		expect(random[0].searchParams.get('lang')).toBe('en');
		expect(random[0].searchParams.has('exclude')).toBe(false);
	});

	it('writes the articles it got into the address, as the page’s own change', async () => {
		fakeServer(some(B, C));
		renderAt('/?kind=article', 3);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B},${C}`));

		// the same entry rewritten, so Back skips the address with none, and
		// marked as the page's own: focus, scroll and the language line stay
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		expect(fillState()).toBe('done');
	});

	it('asks only for what the address’s articles can’t give, leaving them out', async () => {
		const { random } = fakeServer(some(B));
		renderAt(`/?kind=article&id=${A}`, 3);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${A},${B}`));

		expect(random[0].searchParams.get('count')).toBe('1');
		expect(random[0].searchParams.get('exclude')).toBe(A);
	});

	it('asks nothing when the address’s articles give the whole run', async () => {
		const { random } = fakeServer(some(C));
		renderAt(`/?kind=article&id=${A},${B}`, 3);

		await act(async () => {});

		expect(fillState()).toBe('done');
		expect(random).toHaveLength(0);
	});

	it('takes only as many as the run needs', async () => {
		fakeServer(some(B, C, D));
		renderAt('/?kind=article', 3);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B},${C}`));
		expect(readSeen().article).not.toContain(D);
	});

	it('leaves out the articles this tab has shown, the latest first', async () => {
		writeSeen({ practice: [], article: SEEN, quote: [], prose: [], poem: [] });
		const { random } = fakeServer(some(B));
		renderAt(`/?kind=article&id=${A}`, 3);

		await waitFor(() => expect(random).toHaveLength(1));

		expect(random[0].searchParams.get('exclude')).toBe(
			[A, SEEN[1], SEEN[0]].join(',')
		);
	});

	it('puts the articles it got where the page reads them by id: no second request', async () => {
		const { paths } = fakeServer(some(B));
		renderAt('/?kind=article', 2);

		await waitFor(() =>
			expect(screen.getByTestId(`title-${B}`)).toHaveTextContent(
				`Article ${B.slice(0, 4)}`
			)
		);

		expect(paths).toEqual(['/api/articles/random']);
	});

	it('remembers the run’s articles once it has them all', async () => {
		writeSeen({
			practice: [4],
			article: [SEEN[0]],
			quote: [],
			prose: [],
			poem: [],
		});
		fakeServer(some(B, C));
		renderAt('/?kind=article', 3);

		await waitFor(() => expect(fillState()).toBe('done'));

		await waitFor(() =>
			expect(readSeen()).toEqual({
				practice: [4],
				article: [SEEN[0], B, C],
				quote: [],
				prose: [],
				poem: [],
			})
		);
	});

	it('asks again for the rest when an answer is short, leaving the first out', async () => {
		// an article without its text is dropped by the backend after the
		// pick, so an answer can hold fewer than asked (handoff §20)
		const { random } = fakeServer(some(B), some(C));
		renderAt('/?kind=article', 4);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B},${C}`));

		expect(random).toHaveLength(2);
		expect(random[1].searchParams.get('count')).toBe('2');
		expect(random[1].searchParams.get('exclude')).toBe(B);
	});

	it('starts a new round once every article has been shown, never the last one again', async () => {
		writeSeen({ practice: [], article: SEEN, quote: [], prose: [], poem: [] });
		const { random } = fakeServer(NONE_LEFT, some(B));
		renderAt('/?kind=article', 2);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B}`));

		// only the latest left out the second time
		expect(random[1].searchParams.get('exclude')).toBe(SEEN[1]);
		// the round starts again from it
		await waitFor(() => expect(readSeen().article).toEqual([SEEN[1], B]));
	});

	it('types what there is when no other article exists at all', async () => {
		const { random } = fakeServer(NONE_LEFT);
		renderAt(`/?kind=article&id=${A}`, 3);

		await waitFor(() => expect(fillState()).toBe('done'));

		expect(random).toHaveLength(1);
		expect(address()).toBe(`?kind=article&id=${A}`);
	});

	it('fails with a retry for any other failure, which asks again', async () => {
		const { random } = fakeServer(
			{ status: 500, body: { error: 'Internal server error' } },
			some(B)
		);
		renderAt('/?kind=article', 2);
		await waitFor(() => expect(fillState()).toBe('failed'));

		act(() => screen.getByRole('button', { name: 'Retry' }).click());

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B}`));
		expect(random).toHaveLength(2);
	});

	it('says it is filling while the answer is on its way', async () => {
		fakeServer('hold');
		renderAt('/?kind=article', 1);

		await act(async () => {});

		expect(fillState()).toBe('filling');
		expect(address()).toBe('?kind=article');
	});

	it('asks once under Strict Mode, and writes what it got', async () => {
		const { random } = fakeServer(some(B), some(C));
		renderAt('/?kind=article', 2, true);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B}`));
		await act(async () => {});

		expect(random).toHaveLength(1);
	});

	it('asks nothing more when the page draws again', async () => {
		const { random } = fakeServer(some(B), some(C));
		const { rerender } = renderAt('/?kind=article', 2);
		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B}`));

		rerender(<Probe count={2} />);
		await act(async () => {});

		expect(random).toHaveLength(1);
	});

	it('sends the search, and keeps it in the address it writes (plan 11g-3b)', async () => {
		const { random } = fakeServer(some(B));
		renderAt('/?kind=article&q=cat', 2);

		await waitFor(() => expect(address()).toBe(`?kind=article&id=${B}&q=cat`));
		expect(random[0].searchParams.get('q')).toBe('cat');
	});

	it('starts no new round for a search with none left: the memory stays', async () => {
		writeSeen({ practice: [], article: SEEN, quote: [], prose: [], poem: [] });
		const { random } = fakeServer(NONE_LEFT);
		renderAt('/?kind=article&q=zzzz', 2);

		await waitFor(() => expect(fillState()).toBe('done'));

		// asked leaving out fewer each time, then none: no other match
		expect(random.length).toBeGreaterThan(1);
		expect(readSeen().article).toEqual(SEEN);
		expect(address()).toBe('?kind=article&q=zzzz');
	});
});
