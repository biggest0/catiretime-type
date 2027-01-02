import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
	Link,
	useLocation,
	useNavigationType,
	useSearchParams,
} from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { useChosenText } from '@/hooks/useChosenText';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { readSeen, writeSeen } from '@/utils/storage/seenTexts';
import i18n from '@/i18n/config';
import { matchesSearch } from '@/utils/typing/textSearch';
import {
	MAX_SEED,
	practiceQuery,
	readSearch,
	readTextRequest,
} from '@/utils/typing/typingQuery';

const ARTICLE_ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

/**
 * Calls the hook on the address's request, as the home page does, and
 * shows what it chose, the address, and how the address last changed.
 *
 * @returns The three, and a link to Practice with no number (Next's).
 */
function Probe() {
	const [params] = useSearchParams();
	const location = useLocation();
	const navigationType = useNavigationType();
	const chosen = useChosenText(readTextRequest(params), readSearch(params));
	return (
		<>
			<span data-testid="chosen">{JSON.stringify(chosen)}</span>
			<span data-testid="address">{location.search}</span>
			<span data-testid="how">
				{navigationType}
				{isInPageNavigation(location.state) ? ', in the page' : ''}
			</span>
			<Link to={{ search: practiceQuery() }}>Next</Link>
		</>
	);
}

/**
 * Makes each pick the first text not seen yet: a small number at each
 * call, a new one each time, as React Router makes each history entry's
 * key from one (one number for all gives every entry the same key).
 */
function pickFirstUnseen() {
	let call = 0;
	vi.spyOn(Math, 'random').mockImplementation(() => 0.01 + ++call * 1e-6);
}

/** What the hook chose, read back. */
const chosen = () => JSON.parse(screen.getByTestId('chosen').textContent!);

/** The address's query. */
const address = () => screen.getByTestId('address').textContent;

afterEach(async () => {
	vi.restoreAllMocks();
	sessionStorage.clear();
	await i18n.changeLanguage('en');
	localStorage.clear();
});

/**
 * The Practice texts holding a search, by number.
 *
 * @param search - What's searched.
 * @param language - The texts' language.
 * @returns Their numbers, in order.
 */
const matching = (search: string, language: 'en' | 'fr' = 'en') =>
	PRACTICE_TEXTS.filter(({ segments }) =>
		matchesSearch(segments[language], search, language)
	).map(({ id }) => id);

describe('useChosenText', () => {
	it('keeps the Practice text the address names, and the address', () => {
		renderWithProviders(<Probe />, { route: '/?kind=practice&id=7' });

		expect(chosen()).toEqual({ type: 'practice', id: 7 });
		expect(address()).toBe('?kind=practice&id=7');
	});

	it('picks one for a bare address and writes it in, as the page own (owner, 11g)', async () => {
		pickFirstUnseen();
		renderWithProviders(<Probe />, { route: '/' });

		// nothing seen: the first number, at once (no wait, no flash)
		expect(chosen()).toEqual({ type: 'practice', id: 1 });
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));
		// the same entry rewritten, so Back skips the bare address, and
		// marked as the page's own: focus, scroll and the language line stay
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		expect(chosen()).toEqual({ type: 'practice', id: 1 });
	});

	it('writes the very text it shows, under Strict Mode too', async () => {
		// a new number at each call: two picks would show one, write another
		let call = 0;
		vi.spyOn(Math, 'random').mockImplementation(() => (call++ % 20) / 20);
		renderWithProviders(<Probe />, { route: '/', reactStrictMode: true });

		const shown = chosen().id;

		await waitFor(() => expect(address()).toBe(`?kind=practice&id=${shown}`));
		expect(chosen().id).toBe(shown);
	});

	it('picks one not seen yet in this tab', () => {
		writeSeen({
			practice: PRACTICE_TEXTS.slice(1).map(({ id }) => id),
			article: [],
			quote: [],
			prose: [],
			poem: [],
		});
		vi.spyOn(Math, 'random').mockReturnValue(0.99);
		renderWithProviders(<Probe />, { route: '/?kind=practice' });

		expect(chosen()).toEqual({ type: 'practice', id: 1 });
	});

	it('picks another for a new entry with no number (Next)', async () => {
		pickFirstUnseen();
		renderWithProviders(<Probe />, { route: '/' });
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));

		await userEvent.click(screen.getByRole('link', { name: 'Next' }));

		// the first is seen now: the first of the others
		await waitFor(() => expect(address()).toBe('?kind=practice&id=2'));
		expect(chosen()).toEqual({ type: 'practice', id: 2 });
	});

	it('remembers each Practice text shown, in order', async () => {
		pickFirstUnseen();
		renderWithProviders(<Probe />, { route: '/?kind=practice&id=7' });
		expect(readSeen().practice).toEqual([7]);

		await userEvent.click(screen.getByRole('link', { name: 'Next' }));

		await waitFor(() => expect(readSeen().practice).toEqual([7, 1]));
	});

	it('remembers no number that is no text', () => {
		renderWithProviders(<Probe />, { route: '/?kind=practice&id=99' });

		expect(chosen()).toEqual({ type: 'practice', id: 99 });
		expect(readSeen().practice).toEqual([]);
	});

	it('leaves an article as the address asks, and the address as it is', () => {
		const route = `/?kind=article&id=${ARTICLE_ID}`;
		renderWithProviders(<Probe />, { route });

		expect(chosen()).toEqual({ type: 'article', ids: [ARTICLE_ID], from: 1 });
		expect(address()).toBe(`?kind=article&id=${ARTICLE_ID}`);
		expect(readSeen().practice).toEqual([]);
	});

	it('picks among the Practice texts that hold the search, and keeps it in the address (plan 11g-3b)', async () => {
		pickFirstUnseen();
		const found = matching('umbrella');
		expect(found.length).toBeGreaterThan(0);
		renderWithProviders(<Probe />, { route: '/?kind=practice&q=umbrella' });

		expect(chosen()).toEqual({ type: 'practice', id: found[0] });
		await waitFor(() =>
			expect(address()).toBe(`?kind=practice&id=${found[0]}&q=umbrella`)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
	});

	it('picks one of them not seen yet', () => {
		const found = matching('the');
		expect(found.length).toBeGreaterThan(1);
		writeSeen({
			practice: [found[0]],
			article: [],
			quote: [],
			prose: [],
			poem: [],
		});
		pickFirstUnseen();
		renderWithProviders(<Probe />, { route: '/?kind=practice&q=the' });

		expect(chosen()).toEqual({ type: 'practice', id: found[1] });
	});

	it('searches the texts in the page’s language', async () => {
		await i18n.changeLanguage('fr');
		pickFirstUnseen();
		const found = matching('parapluie', 'fr');
		expect(found.length).toBeGreaterThan(0);
		renderWithProviders(<Probe />, { route: '/fr/?kind=practice&q=parapluie' });

		expect(chosen()).toEqual({ type: 'practice', id: found[0] });
	});

	it('says no Practice text matches, leaving the address as it is (owner, 11g: 4a)', async () => {
		renderWithProviders(<Probe />, { route: '/?kind=practice&q=zzzz' });

		expect(chosen()).toEqual({ type: 'noMatch', kind: 'practice' });
		await act(async () => {});
		expect(address()).toBe('?kind=practice&q=zzzz');
		expect(readSeen().practice).toEqual([]);
	});

	it('keeps the text an address names, whatever the search', () => {
		renderWithProviders(<Probe />, { route: '/?kind=practice&id=7&q=zzzz' });

		expect(chosen()).toEqual({ type: 'practice', id: 7 });
	});
});

describe('useChosenText, a Practice test (owner, 12.13e)', () => {
	it("keeps a test's length as it picks a text and writes it in", async () => {
		pickFirstUnseen();
		renderWithProviders(<Probe />, { route: '/?kind=practice&words=25' });

		expect(chosen()).toEqual({
			type: 'practice',
			id: 1,
			length: { type: 'words', count: 25 },
		});
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1&words=25'));
	});

	it('keeps the length with no text holding the search, so the toolbar still shows it', () => {
		renderWithProviders(<Probe />, {
			route: '/?kind=practice&words=25&q=zzzz',
		});

		expect(chosen()).toEqual({
			type: 'noMatch',
			kind: 'practice',
			length: { type: 'words', count: 25 },
		});
	});

	it('keeps the text and length an address names, writing nothing', () => {
		renderWithProviders(<Probe />, { route: '/?kind=practice&id=7&time=60' });

		expect(chosen()).toEqual({
			type: 'practice',
			id: 7,
			length: { type: 'time', seconds: 60 },
		});
		expect(address()).toBe('?kind=practice&id=7&time=60');
	});
});

describe('useChosenText, drills (plan 12.5e)', () => {
	it('gives lesson 1 when Drills names none, and writes it in, as the page own (owner, 12.5e: 2a)', async () => {
		renderWithProviders(<Probe />, { route: '/?kind=drill' });

		// at once: lesson 1 needs nothing loaded to be named
		expect(chosen()).toEqual({ type: 'drill', id: '1', test: null });
		await waitFor(() => expect(address()).toBe('?kind=drill&id=1'));
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		expect(chosen()).toEqual({ type: 'drill', id: '1', test: null });
	});

	it("keeps a random test's length and seed as it writes lesson 1 in", async () => {
		renderWithProviders(<Probe />, { route: '/?kind=drill&time=60&seed=5' });

		await waitFor(() =>
			expect(address()).toBe('?kind=drill&id=1&time=60&seed=5')
		);
		expect(chosen()).toEqual({
			type: 'drill',
			id: '1',
			test: { length: { type: 'time', seconds: 60 }, seed: 5 },
		});
	});

	it('leaves the lesson an address names as it is, remembering nothing', async () => {
		renderWithProviders(<Probe />, { route: '/?kind=drill&id=7' });

		expect(chosen()).toEqual({ type: 'drill', id: '7', test: null });
		await act(async () => {});
		expect(address()).toBe('?kind=drill&id=7');
		expect(screen.getByTestId('how')).toHaveTextContent('POP');
		expect(readSeen().practice).toEqual([]);
	});
});

describe('useChosenText, a random test (plan 12.5f)', () => {
	it('picks a seed for a test with none and writes it in, as the page own (12.4c: 4a)', async () => {
		renderWithProviders(<Probe />, { route: '/?kind=drill&id=7&chunks=25' });

		// at once: the test is on screen before the address has it
		const shown = chosen();
		expect(shown).toMatchObject({
			type: 'drill',
			id: '7',
			test: { length: { type: 'chunks', count: 25 } },
		});
		expect(shown.test.seed).toBeGreaterThanOrEqual(1);
		expect(shown.test.seed).toBeLessThanOrEqual(MAX_SEED);
		await waitFor(() =>
			expect(address()).toBe(
				`?kind=drill&id=7&chunks=25&seed=${shown.test.seed}`
			)
		);
		expect(screen.getByTestId('how')).toHaveTextContent('REPLACE, in the page');
		expect(chosen()).toEqual(shown);
	});

	it('writes the very seed it shows, under Strict Mode too', async () => {
		// a new number at each call: two picks would show one, write another
		let call = 0;
		vi.spyOn(Math, 'random').mockImplementation(() => (call++ % 20) / 20);
		renderWithProviders(<Probe />, {
			route: '/?kind=drill&id=7&chunks=25',
			reactStrictMode: true,
		});

		const seed = chosen().test.seed;

		await waitFor(() =>
			expect(address()).toBe(`?kind=drill&id=7&chunks=25&seed=${seed}`)
		);
		expect(chosen().test.seed).toBe(seed);
	});

	it('picks a seed for lesson 1 too when Drills names neither', async () => {
		renderWithProviders(<Probe />, { route: '/?kind=drill&chunks=10' });

		const { seed } = chosen().test;
		await waitFor(() =>
			expect(address()).toBe(`?kind=drill&id=1&chunks=10&seed=${seed}`)
		);
	});

	it('keeps the seed an address names, writing nothing', async () => {
		renderWithProviders(<Probe />, {
			route: '/?kind=drill&id=7&chunks=25&seed=482193',
		});

		expect(chosen().test).toEqual({
			length: { type: 'chunks', count: 25 },
			seed: 482193,
		});
		await act(async () => {});
		expect(screen.getByTestId('how')).toHaveTextContent('POP');
	});
});
