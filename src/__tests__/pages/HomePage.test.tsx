import {
	act,
	cleanup,
	fireEvent,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PageBarSlot } from '@/components/layout/header/PageBar';
import { DRILL_LESSONS } from '@/constants/drillLessons';
import { APP_SETTING } from '@/constants/keys';
import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import HomePage from '@/pages/HomePage';
import type { ArticleDetailDTO } from '@/types/articleDto';
import type { DrillDTO } from '@/types/drillDto';
import type { PassageDetailDTO } from '@/types/passageDto';
import type { QuoteDTO } from '@/types/quoteDto';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';
import { getAppSetting } from '@/utils/storage/localStorageUtils';
import { drillText, timedDrillText } from '@/utils/typing/drills';
import {
	practiceWordsText,
	timedPracticeText,
} from '@/utils/typing/practiceRun';
import { prepareText } from '@/utils/typing/prepareText';
import { matchesSearch } from '@/utils/typing/textSearch';

/**
 * The home page under the header's bar, where its row above the text goes
 * (0.7.1). A redraw must give the same shape, or React starts a new page.
 *
 * @returns The two.
 */
const homeWithBar = () => (
	<>
		<PageBarSlot />
		<HomePage />
	</>
);

/**
 * Renders the home page and gives its parts.
 *
 * @returns The typing field, the text drawn (every character, in order)
 *   and Testing Library's result.
 */
function renderHome() {
	const result = renderWithProviders(homeWithBar());
	const drawnText = () =>
		[...result.container.querySelectorAll('[data-index]')]
			.map((char) => char.textContent)
			.join('');
	// its name is in the page's language (HiddenInput.test.tsx checks it)
	const field = screen.getByRole('textbox');
	return { field, drawnText, ...result };
}

/**
 * Types through the field as a browser does: a `beforeinput` event.
 *
 * @param field - The typing field.
 * @param text - What the key types.
 */
function insert(field: HTMLElement, text: string) {
	fireEvent(
		field,
		new InputEvent('beforeinput', {
			inputType: 'insertText',
			data: text,
			bubbles: true,
			cancelable: true,
		})
	);
}

/** The first Practice text, which a bare address picks here (below). */
const FIRST = PRACTICE_TEXTS[0].segments;

beforeEach(() => {
	// the pick for a bare address: the first not seen yet (plan 11g), each
	// call a new number all the same, as React Router makes each history
	// entry's key from one (one number for all gave every entry one key)
	let call = 0;
	vi.spyOn(Math, 'random').mockImplementation(() => 0.01 + ++call * 1e-6);
});

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
	// the texts this tab has shown
	sessionStorage.clear();
});

describe('HomePage', () => {
	it('shows a Practice text in English, with its typing field', () => {
		const { drawnText } = renderHome();

		for (const { text } of FIRST.en) {
			expect(drawnText()).toContain(text);
		}
	});

	it('shows the keyboard shortcuts after the run, Restart before them (owner, 12.11)', () => {
		renderHome();

		const shortcuts = screen.getByRole('region', {
			name: en.TYPING.SHORTCUTS,
		});
		const restart = screen.getByRole('button', { name: en.TYPING.RESTART });
		// in the page's order: the run, then the shortcuts, then the footer
		expect(
			restart.compareDocumentPosition(shortcuts) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('shows a Practice text in French', async () => {
		await i18n.changeLanguage('fr');
		const { drawnText } = renderHome();

		for (const { text } of FIRST.fr) {
			expect(drawnText()).toContain(text);
		}
	});

	it('starts a new run on the other text when the language changes', async () => {
		const { field, container, drawnText } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		fireEvent(
			field,
			new InputEvent('beforeinput', {
				inputType: 'insertText',
				data: FIRST.en[0].text[0],
				bubbles: true,
				cancelable: true,
			})
		);
		expect(first()).toHaveClass('text-typing-correct');

		await act(() => i18n.changeLanguage('fr'));

		expect(drawnText()).toContain(FIRST.fr[0].text);
		expect(first()).toHaveClass('text-typing-pending');
	});

	it('keeps the run when the page is drawn again: the same text', () => {
		const { field, container, rerender } = renderHome();
		fireEvent(
			field,
			new InputEvent('beforeinput', {
				inputType: 'insertText',
				data: FIRST.en[0].text[0],
				bubbles: true,
				cancelable: true,
			})
		);

		// as the app's layout does, on a navigation or a sign-in
		rerender(homeWithBar());

		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-correct'
		);
	});

	it('types in strict mode when it is saved (plan 9.3f)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { errorMode: 'strict' } })
		);
		const { field, container } = renderHome();

		// strict: a wrong key holds the caret, the right one then corrects it
		insert(field, 'x');
		insert(field, FIRST.en[0].text[0]);

		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-corrected'
		);
	});

	it.each([
		['relaxed', 'text-typing-correct'],
		['exact', 'text-typing-incorrect'],
	] as const)(
		'types in the saved typography, %s: a plain apostrophe for a curly one (plan 9.3f)',
		(typography, state) => {
			localStorage.setItem(
				APP_SETTING,
				JSON.stringify({ typing: { typography } })
			);
			const { field, container } = renderHome();
			// the first Practice text's first curly apostrophe ("baker’s"),
			// found in the text
			const curly = () =>
				[...container.querySelectorAll('[data-index]')].find(
					(char) => char.textContent === '\u2019'
				)!;
			const index = Number(curly().getAttribute('data-index'));

			// lenient (the default): the caret moves on past the wrong keys
			insert(field, 'x'.repeat(index));
			insert(field, "'");

			expect(curly()).toHaveClass(state);
		}
	);

	it('starts a new run in strict mode when another tab saves it', () => {
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');
		expect(first()).toHaveClass('text-typing-incorrect');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { errorMode: 'strict' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});
		expect(first()).toHaveClass('text-typing-pending');

		insert(field, 'x');
		insert(field, FIRST.en[0].text[0]);
		expect(first()).toHaveClass('text-typing-corrected');
	});

	it('starts a new run with a setting chosen in its settings (plan 10b)', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');
		expect(first()).toHaveClass('text-typing-incorrect');

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		await user.click(
			await screen.findByRole('radio', { name: en.TYPING.ERROR_STRICT })
		);
		await user.keyboard('{Escape}');

		// a new run, and a strict one: a wrong key holds the caret
		expect(first()).toHaveClass('text-typing-pending');
		insert(field, 'x');
		insert(field, FIRST.en[0].text[0]);
		expect(first()).toHaveClass('text-typing-corrected');
	});

	it('draws the caret in the saved look (plan 10d)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { caretStyle: 'underline' } })
		);
		const { container } = renderHome();

		expect(container.querySelector('[data-caret]')).toHaveAttribute(
			'data-caret',
			'underline'
		);
	});

	it('keeps the run when a display setting changes: no new run (plan 10d)', () => {
		const { field, container } = renderHome();
		const first = () => container.querySelector('[data-index="0"]');
		insert(field, 'x');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { caretStyle: 'block', smoothCaret: false } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(first()).toHaveClass('text-typing-incorrect');
		expect(container.querySelector('[data-caret]')).toHaveAttribute(
			'data-caret',
			'block'
		);
	});

	it('shows the live accuracy when it is saved on (plan 10e)', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { showLiveAccuracy: true, showLiveWpm: false } })
		);
		renderHome();

		expect(screen.getByText(en.TYPING.LIVE_ACCURACY)).toBeInTheDocument();
		expect(screen.queryByText(en.TYPING.LIVE_SPEED)).toBeNull();
	});

	it('draws the text with the saved lines and size, the run kept on a change (plan 10f)', () => {
		const { field, container } = renderHome();
		insert(field, 'x');
		const surface = () =>
			container.querySelector('[aria-hidden="true"].overflow-hidden');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { visibleLines: 5, fontSize: 'xl' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(surface()).toHaveClass('h-[5lh]', 'text-3xl');
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-incorrect'
		);
	});

	it('draws the text in the saved font, the run kept on a change (plan 10g)', () => {
		const { field, container } = renderHome();
		insert(field, 'x');
		const surface = () =>
			container.querySelector('[aria-hidden="true"].overflow-hidden');

		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { font: 'plex-mono' } })
		);
		act(() => {
			window.dispatchEvent(new StorageEvent('storage', { key: APP_SETTING }));
		});

		expect(surface()).toHaveClass('font-plex-mono');
		// the wrong first key still shows: the same run
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-incorrect'
		);
	});

	it('names the page for screen readers only: the text is the page', () => {
		renderHome();

		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.HOME.TITLE })
		).toHaveClass('sr-only');
	});

	it("spans the page with the text, as the header does, centred from tablet width in the room under the text's line (owner, after 11g-3b; 0.7.1)", () => {
		const { container } = renderHome();
		const section = container.querySelector('section');
		const column = section!.firstElementChild!.nextElementSibling!;

		// no narrower column of its own: <main>'s width (e2e measures it)
		expect(column).toContainElement(screen.getByRole('textbox'));
		expect(column).toHaveClass('w-full');
		expect(column.className).not.toMatch(/max-w-/);
		// the room <main> has between the header and the footer, from md
		// (12.5j-4; e2e measures it: no scroll where the window has room)
		expect(section).toHaveClass('md:flex-1');
		expect(section!.className).not.toMatch(/min-h-/);
		// the room under the line, the run in its middle (e2e measures it)
		const room = screen.getByRole('textbox').closest('.md\\:justify-center');
		expect(room).toHaveClass('md:flex-1');
		expect(column).toContainElement(room as HTMLElement);
		expect(
			screen
				.getByText(en.TYPING.KIND_PRACTICE_HINT)
				.compareDocumentPosition(room!) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('puts the settings’ gear above the text, on the right (owner, 10a)', () => {
		const { field } = renderHome();

		const gear = screen.getByRole('button', { name: en.TYPING.SETTINGS });
		// before the text in the page's order: Shift+Tab from the field
		// reaches it, Tab still reaches Restart
		expect(
			gear.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// the row's right end (plan 11g-3a)
		expect(gear.parentElement).toHaveClass('ml-auto');
	});

	it('closes the settings on Esc without starting the run again', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();
		insert(field, FIRST.en[0].text[0]);

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		expect(await screen.findByRole('dialog')).toBeInTheDocument();
		await user.keyboard('{Escape}');

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-correct'
		);
	});

	it('keeps a letter typed in the open settings out of the text', async () => {
		const user = userEvent.setup();
		const { field, container } = renderHome();

		await user.click(screen.getByRole('button', { name: en.TYPING.SETTINGS }));
		expect(await screen.findByRole('dialog')).toBeInTheDocument();
		await user.keyboard('a');

		expect(field).not.toHaveFocus();
		expect(container.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-pending'
		);
	});
});

const ARTICLE_ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
const ARTICLE_ADDRESS = `/?kind=article&id=${ARTICLE_ID}`;

/** The article, as the backend sends it. */
const ARTICLE: ArticleDetailDTO = {
	_id: ARTICLE_ID,
	title: 'Cat Wins Election',
	summary: 'A landslide.',
	date_published: '2026-03-27T10:00:00.000Z',
	main_category: 'politics',
	sub_category: [],
	paragraphs: ['The cat won.', 'Nobody else ran.'],
};

/** The article the random route gives (plan 11g-2). */
const RANDOM: ArticleDetailDTO = {
	...ARTICLE,
	_id: '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6',
	title: 'Dog Joins Senate',
	paragraphs: ['The dog took a seat.', 'It sat well.'],
};

/**
 * Replaces fetch: each answer in turn (the last one again after that) for
 * the article; the random route gives `RANDOM` (11g-2), and so does its id.
 *
 * @param answers - Each answer's status and body (the article by default),
 *   or `'hold'` for one still on its way.
 * @returns The requests, in order.
 */
function serve(
	...answers: ({ status: number; body?: unknown } | 'hold')[]
): Request[] {
	const received: Request[] = [];
	let asked = 0;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		const { pathname } = new URL(request.url);
		if (pathname === '/api/articles/random') {
			return json(200, { articles: [RANDOM] });
		}
		if (pathname.endsWith(RANDOM._id)) return json(200, RANDOM);
		asked += 1;
		const answer = answers[Math.min(asked, answers.length) - 1];
		if (answer === 'hold') return new Promise<Response>(() => {});
		return json(answer.status, answer.body ?? ARTICLE);
	});
	return received;
}

/**
 * Shows the address's query, as the page last left it.
 *
 * @returns The query.
 */
function Address() {
	return <span data-testid="address">{useLocation().search}</span>;
}

/**
 * Renders the home page at an address.
 *
 * @param route - The page's address, query included.
 * @returns The text drawn (every character, in order), the line in the
 *   text's place, the address's query, and Testing Library's result.
 */
function renderAt(route: string) {
	// inside the app's <main>, where focusPageStart() looks for the heading,
	// under the header's bar, where the row above the text goes (0.7.1)
	const result = renderWithProviders(
		<>
			<PageBarSlot />
			<main id={MAIN_CONTENT_ID}>
				<HomePage />
			</main>
			<Address />
		</>,
		{ route }
	);
	const drawnText = () =>
		[...result.container.querySelectorAll('[data-index]')]
			.map((char) => char.textContent)
			.join('');
	const status = () => screen.getByRole('status');
	const address = () => screen.getByTestId('address').textContent;
	return { drawnText, status, address, ...result };
}

describe('HomePage, with an article in its address (plan 11d)', () => {
	it('types the article the address names, credited to Çatire Time above it, under the row (owner, 0.7.1)', async () => {
		serve({ status: 200 });
		const { drawnText } = renderAt(ARTICLE_ADDRESS);

		const field = await screen.findByRole('textbox');

		// its first paragraph: one a run by default (plan 11e)
		expect(drawnText()).toContain('The cat won.');
		const credit = screen.getByRole('link', {
			name: en.TYPING.CREDIT_LINK.replace('{{title}}', ARTICLE.title).replace(
				'{{publisher}}',
				PARENT_SITE.name
			),
		});
		expect(credit).toHaveAttribute(
			'href',
			`${PARENT_SITE.url}/article/${ARTICLE_ID}`
		);
		// the text's line, in the kind's description's place: before the text
		expect(
			credit.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			screen.getByText(
				en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
			)
		).not.toBeVisible();
	});

	it("says what the kind is in the text's line while the article loads, then its credit (owner, 0.7.1)", async () => {
		serve({ status: 200 });
		renderAt(ARTICLE_ADDRESS);
		const hint = en.TYPING.KIND_ARTICLE_HINT.replace(
			'{{parentSite}}',
			PARENT_SITE.name
		);

		expect(screen.getByText(hint)).toBeVisible();

		await screen.findByRole('textbox');
		expect(screen.getByText(hint)).not.toBeVisible();
	});

	it('keeps the credit with the results once the run is finished (owner, 0.7.1)', async () => {
		serve({ status: 200 });
		renderAt(ARTICLE_ADDRESS);
		const field = await screen.findByRole('textbox');

		insert(field, 'The cat won.');
		await screen.findByRole('region', { name: en.TYPING.RESULTS });

		expect(
			screen.getByRole('link', {
				name: en.TYPING.CREDIT_LINK.replace('{{title}}', ARTICLE.title).replace(
					'{{publisher}}',
					PARENT_SITE.name
				),
			})
		).toBeInTheDocument();
	});

	it("says it is loading, in the text's place, the gear usable (owner, 11d: 1a)", async () => {
		serve('hold');
		const { status } = renderAt(ARTICLE_ADDRESS);

		await act(async () => {});

		expect(status()).toHaveTextContent(en.TYPING.ARTICLE_LOADING);
		expect(
			screen.getByRole('button', { name: en.TYPING.SETTINGS })
		).toBeInTheDocument();
		expect(screen.queryByRole('textbox')).not.toBeInTheDocument(); // the page's, not the run's: they stay while it loads (12.11)
		expect(
			screen.getByRole('region', { name: en.TYPING.SHORTCUTS })
		).toBeInTheDocument();
	});

	it("says an article the backend doesn't have wasn't found, with a link to Practice (2a)", async () => {
		serve({
			status: 404,
			body: { error: 'Article not found', code: 'ARTICLE_NOT_FOUND' },
		});
		const { status } = renderAt(ARTICLE_ADDRESS);

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.ARTICLE_NOT_FOUND)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.TYPE_SOMETHING_ELSE })
		).toHaveAttribute('href', '/');
	});

	it("says an id that can't be an article's wasn't found, asking nothing", () => {
		const received = serve({ status: 200 });
		const { status } = renderAt('/?kind=article&id=..');

		expect(status()).toHaveTextContent(en.TYPING.ARTICLE_NOT_FOUND);
		expect(received).toHaveLength(0);
	});

	it('asks for French on the French page, and links to the French Practice', async () => {
		await i18n.changeLanguage('fr');
		const received = serve({
			status: 404,
			body: { error: 'Article not found', code: 'ARTICLE_NOT_FOUND' },
		});
		renderAt(`/fr${ARTICLE_ADDRESS}`);

		const link = await screen.findByRole('link', {
			name: fr.TYPING.TYPE_SOMETHING_ELSE,
		});
		expect(link).toHaveAttribute('href', '/fr/');
		expect(new URL(received[0].url).searchParams.get('lang')).toBe('fr');
	});

	it('offers Try Again after a failed load, which loads it, focus at the page start (3a)', async () => {
		const user = userEvent.setup();
		const received = serve(
			{ status: 500, body: { error: 'Internal server error' } },
			{ status: 200 }
		);
		const { status } = renderAt(ARTICLE_ADDRESS);
		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.ARTICLE_LOAD_ERROR)
		);

		await user.click(screen.getByRole('button', { name: en.COMMON.RETRY }));

		await screen.findByRole('textbox');
		expect(received).toHaveLength(2);
		// the button that had focus is gone: the page's start takes it
		expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
	});

	it('offers a Practice text after a failed load, which needs no server (owner, 11g-2: 2b)', async () => {
		serve({ status: 500, body: { error: 'Internal server error' } });
		const { status } = renderAt(ARTICLE_ADDRESS);

		const link = await screen.findByRole('link', {
			name: en.TYPING.TYPE_PRACTICE,
		});

		expect(status()).toHaveTextContent(
			`${en.TYPING.ARTICLE_LOAD_ERROR} ${en.TYPING.TYPE_PRACTICE}`
		);
		expect(link).toHaveAttribute('href', '/?kind=practice');
		expect(
			screen.getByRole('button', { name: en.COMMON.RETRY })
		).toBeInTheDocument();
	});

	it('links to the French Practice texts on the French page', async () => {
		await i18n.changeLanguage('fr');
		serve({ status: 500, body: { error: 'Internal server error' } });
		renderAt(`/fr${ARTICLE_ADDRESS}`);

		expect(
			await screen.findByRole('link', { name: fr.TYPING.TYPE_PRACTICE })
		).toHaveAttribute('href', '/fr/?kind=practice');
	});
});

describe('HomePage, the Practice texts (plan 11g)', () => {
	it('picks one for a bare address, asking nothing, and writes its number in', async () => {
		const received = serve({ status: 200 });
		const { drawnText, address } = renderAt('/');

		expect(drawnText()).toContain(FIRST.en[0].text);
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));
		expect(received).toHaveLength(0);
	});

	it('types the one its address names, in the page’s language', async () => {
		await i18n.changeLanguage('fr');
		const seventh = PRACTICE_TEXTS[6];
		const { drawnText, address } = renderAt(
			`/fr/?kind=practice&id=${seventh.id}`
		);

		expect(drawnText()).toContain(seventh.segments.fr[0].text);
		expect(address()).toBe('?kind=practice&id=7');
	});

	it.each(['99', 'seven'])(
		'says a number that is no text (%s) wasn’t found, with a link to Practice',
		(id) => {
			const { status } = renderAt(`/?kind=practice&id=${id}`);

			expect(status()).toHaveTextContent(en.TYPING.TEXT_NOT_FOUND);
			expect(
				screen.getByRole('link', { name: en.TYPING.TYPE_SOMETHING_ELSE })
			).toHaveAttribute('href', '/');
		}
	);

	it('goes to one not seen yet with Next, a link, each with its address (owner, 11g)', async () => {
		const user = userEvent.setup();
		const { drawnText, container, address } = renderAt('/');
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));

		typeToTheEnd(container);
		const next = await screen.findByRole('link', { name: en.TYPING.NEXT });
		expect(next).toHaveAttribute('href', '/?kind=practice');
		await user.click(next);

		// the first is seen: the first of the others
		await waitFor(() => expect(address()).toBe('?kind=practice&id=2'));
		expect(drawnText()).toContain(PRACTICE_TEXTS[1].segments.en[0].text);

		typeToTheEnd(container);
		await user.click(await screen.findByRole('link', { name: en.TYPING.NEXT }));
		await waitFor(() => expect(address()).toBe('?kind=practice&id=3'));
		expect(drawnText()).toContain(PRACTICE_TEXTS[2].segments.en[0].text);
	});
});

/**
 * Types to the end of the text on the page: any key moves the caret on in
 * lenient mode (the default), so one character per character drawn
 * finishes it. Sent as one input event (the engine moves on character by
 * character within it), so the page draws once: a key at a time drew a
 * backup text (a Practice text now) about 260 times, and two of them took
 * the test past 5 s under a full run's load (found in 11f).
 *
 * @param container - The page.
 */
function typeToTheEnd(container: HTMLElement) {
	const field = screen.getByRole('textbox');
	const characters = container.querySelectorAll('[data-index]').length;
	insert(field, 'x'.repeat(characters));
}

describe('HomePage, the paragraphs a run takes and Next (plan 11e)', () => {
	it('offers the paragraphs on News, the saved count shown; 2 chosen types two (owner, 12.13)', async () => {
		const user = userEvent.setup();
		serve({ status: 200 });
		const { drawnText } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		const paragraphs = screen.getByRole('group', {
			name: en.TYPING.SETTING_PARAGRAPHS,
		});
		// closed, the count shown; opened, the count pressed
		const toggle = within(paragraphs).getByRole('button', {
			name: `${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_1}`,
		});
		await user.click(toggle);
		expect(
			within(paragraphs).getByRole('button', { name: en.TYPING.PARAGRAPHS_1 })
		).toHaveAttribute('aria-pressed', 'true');
		await user.click(
			within(paragraphs).getByRole('button', { name: en.TYPING.PARAGRAPHS_2 })
		);

		expect(drawnText()).toContain('The cat won.');
		expect(drawnText()).toContain('Nobody else ran.');
	});

	it('offers no paragraphs on a Practice text (owner, 12.13: each kind its own)', () => {
		renderAt('/?kind=practice&id=1');

		expect(
			screen.queryByRole('group', { name: en.TYPING.SETTING_PARAGRAPHS })
		).not.toBeInTheDocument();
	});

	it("types the article's first paragraph by default, Next to the second", async () => {
		serve({ status: 200 });
		const { drawnText, container } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		expect(drawnText()).toContain('The cat won.');
		expect(drawnText()).not.toContain('Nobody else ran.');
		typeToTheEnd(container);

		expect(
			await screen.findByRole('link', { name: en.TYPING.NEXT })
		).toHaveAttribute('href', `${ARTICLE_ADDRESS}&from=2`);
	});

	it("types the paragraph the address starts from; after the article's last, Next goes to random articles (11g-2)", async () => {
		const user = userEvent.setup();
		serve({ status: 200 });
		const { drawnText, container, address } = renderAt(
			`${ARTICLE_ADDRESS}&from=2`
		);
		await screen.findByRole('textbox');

		expect(drawnText()).toContain('Nobody else ran.');
		expect(drawnText()).not.toContain('The cat won.');
		typeToTheEnd(container);

		const next = await screen.findByRole('link', { name: en.TYPING.NEXT });
		expect(next).toHaveAttribute('href', '/?kind=article');
		await user.click(next);

		// a random one, its id written in
		await waitFor(() =>
			expect(address()).toBe(`?kind=article&id=${RANDOM._id}`)
		);
		await waitFor(() => expect(drawnText()).toContain(RANDOM.paragraphs[0]));
	});

	it('fills a run of 3 from a random article, crediting both, both in the address (11g-2)', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { paragraphsPerRun: 3 } })
		);
		const received = serve({ status: 200 });
		const { drawnText, address, status } = renderAt(ARTICLE_ADDRESS);
		expect(status()).toHaveTextContent(en.TYPING.ARTICLE_LOADING);

		await screen.findByRole('textbox');

		expect(drawnText()).toContain('The cat won.');
		expect(drawnText()).toContain('Nobody else ran.');
		expect(drawnText()).toContain(RANDOM.paragraphs[0]);
		expect(drawnText()).not.toContain(RANDOM.paragraphs[1]);
		expect(address()).toBe(`?kind=article&id=${ARTICLE_ID},${RANDOM._id}`);
		for (const title of [ARTICLE.title, RANDOM.title]) {
			expect(
				screen.getByRole('link', {
					name: en.TYPING.CREDIT_LINK.replace('{{title}}', title).replace(
						'{{publisher}}',
						PARENT_SITE.name
					),
				})
			).toHaveTextContent(title);
		}
		// no second request for the random one, read by its id
		expect(received).toHaveLength(2);
	});

	it('types the whole article with 2 paragraphs a run, from the settings', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { paragraphsPerRun: 2 } })
		);
		serve({ status: 200 });
		const { drawnText } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		expect(drawnText()).toContain('The cat won.');
		expect(drawnText()).toContain('Nobody else ran.');
	});
});

describe('HomePage, the language switched around a run (plan 11h)', () => {
	it('starts again at once in the new language mid-run (owner, 11h: 1b)', async () => {
		const { drawnText } = renderAt('/');
		insert(screen.getByRole('textbox'), FIRST.en[0].text[0]);

		await act(() => i18n.changeLanguage('fr'));

		expect(drawnText()).toContain(FIRST.fr[0].text);
		expect(document.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-pending'
		);
	});

	it('keeps the results when the language changes after the finish, the new language from Restart (owner, 11h: 2a)', async () => {
		const user = userEvent.setup();
		const { container, drawnText } = renderAt('/');
		typeToTheEnd(container);
		expect(
			await screen.findByRole('region', { name: en.TYPING.RESULTS })
		).toBeInTheDocument();

		await act(() => i18n.changeLanguage('fr'));

		// the results stay, now in French words
		expect(
			screen.getByRole('region', { name: fr.TYPING.RESULTS })
		).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: fr.TYPING.RESTART }));
		expect(drawnText()).toContain(FIRST.fr[0].text);
	});

	it('gives the new text at once for a new paragraph count after the finish (11e, kept)', async () => {
		const user = userEvent.setup();
		serve({ status: 200 });
		const { container, drawnText } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');
		typeToTheEnd(container);
		await screen.findByRole('region', { name: en.TYPING.RESULTS });

		// in the toolbar, the dialog's row gone (12.13d)
		const paragraphs = screen.getByRole('group', {
			name: en.TYPING.SETTING_PARAGRAPHS,
		});
		await user.click(
			within(paragraphs).getByRole('button', { expanded: false })
		);
		await user.click(
			within(paragraphs).getByRole('button', { name: en.TYPING.PARAGRAPHS_2 })
		);

		// the whole article, a new run: the count is part of the text asked for
		expect(drawnText()).toContain('Nobody else ran.');
	});
});

/**
 * The kind's dropdown (base-ui's Select trigger, plan 0.7.1).
 *
 * @returns The trigger.
 */
function kindDropdown() {
	return screen.getByRole('combobox', { name: en.TYPING.KIND });
}

/**
 * Chooses a kind from the dropdown's list, as a pointer does.
 *
 * @param user - The test's user.
 * @param name - The kind's name.
 */
async function chooseKind(
	user: ReturnType<typeof userEvent.setup>,
	name: string
) {
	await user.click(kindDropdown());
	await user.click(await screen.findByRole('option', { name }));
}

/**
 * A text as the surface draws it, prepared as the run prepares it
 * (relaxed: an ellipsis as three dots), one line.
 *
 * @param text - The text.
 * @returns What's drawn.
 */
const drawnLine = (text: string) =>
	prepareText([{ text, breakAfter: 'end' }], 'relaxed').graphemes.join('');

/**
 * Picks a length in one of a kind's groups in the toolbar: opened, then
 * the length.
 *
 * @param user - The test's user.
 * @param group - The group's name.
 * @param length - The length, as its button reads: `'25'`.
 */
async function pickIn(
	user: ReturnType<typeof userEvent.setup>,
	group: string,
	length: string
) {
	const choice = screen.getByRole('group', { name: group });
	await user.click(within(choice).getByRole('button', { expanded: false }));
	await user.click(within(choice).getByRole('button', { name: length }));
}

describe("HomePage, Practice's Words and Seconds (owner, 12.13e)", () => {
	it('offers Words and Seconds on Practice, the whole text until one is on', () => {
		const { drawnText } = renderAt('/?kind=practice&id=7');

		expect(
			screen.getByRole('group', { name: en.TYPING.WORDS_CHOICE })
		).toBeInTheDocument();
		expect(
			screen.getByRole('group', { name: en.TYPING.SECONDS })
		).toBeInTheDocument();
		// the whole text, its two paragraphs: a break between them
		expect(drawnText()).toContain(PRACTICE_TEXTS[6].segments.en[1].text);
		expect(
			document.querySelectorAll('main [data-index] + br')
		).not.toHaveLength(0);
	});

	it('types the first 25 words of the text, one line, once Words 25 is picked (owner: "we only show the first 25 words")', async () => {
		const user = userEvent.setup();
		const { drawnText, address } = renderAt('/?kind=practice&id=7');

		await pickIn(user, en.TYPING.WORDS_CHOICE, '25');

		await waitFor(() => expect(address()).toBe('?kind=practice&id=7&words=25'));
		expect(drawnText()).toBe(drawnLine(practiceWordsText(7, 'en', 25)));
		expect(document.querySelectorAll('main [data-index] + br')).toHaveLength(0);
		// New Text: another text, the same 25 words
		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=practice&words=25');
	});

	it('types a timed test once Seconds 30 is picked, the time left under the text', async () => {
		const user = userEvent.setup();
		const { drawnText, address } = renderAt('/?kind=practice&id=7');

		await pickIn(user, en.TYPING.SECONDS, '30');

		await waitFor(() => expect(address()).toBe('?kind=practice&id=7&time=30'));
		expect(drawnText()).toBe(drawnLine(timedPracticeText(7, 'en')));
		expect(
			screen.getByText(en.TYPING.TIME_LEFT).parentElement
		).toHaveTextContent(`${en.TYPING.TIME_LEFT} 0:30`);
	});

	it('goes back to the whole text when the length on is pressed again', async () => {
		const user = userEvent.setup();
		const { address } = renderAt('/?kind=practice&id=7&words=25');

		await pickIn(user, en.TYPING.WORDS_CHOICE, '25');

		await waitFor(() => expect(address()).toBe('?kind=practice&id=7'));
	});
});

describe('HomePage, Practice\'s last choice remembered (owner, 12.13f: "Remember it, as Drills")', () => {
	it('saves a pick, and the home page opens with it the next time, a new text picked', async () => {
		const user = userEvent.setup();
		const first = renderAt('/?kind=practice&id=7');

		await pickIn(user, en.TYPING.SECONDS, '30');

		await waitFor(() =>
			expect(getAppSetting().typing).toMatchObject({
				practiceMode: 'time',
				practiceSeconds: 30,
			})
		);
		first.unmount();

		// another visit, to the bare address: a Practice text, timed
		const { address } = renderAt('/');
		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=practice&id=\d+&time=30$/)
		);
	});

	it('opens Practice with it when Practice is chosen from another kind', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { practiceMode: 'words', practiceWords: 50 } })
		);
		const user = userEvent.setup();
		serveDrills();
		const { address } = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');

		await chooseKind(user, en.TYPING.KIND_PRACTICE);

		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=practice&id=\d+&words=50$/)
		);
	});

	it("types a shared link's text as it names it, whole, changing nothing saved", async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { practiceMode: 'words', practiceWords: 25 } })
		);
		const { address } = renderAt('/?kind=practice&id=7');
		await act(async () => {});

		expect(address()).toBe('?kind=practice&id=7');
		expect(
			document.querySelectorAll('main [data-index] + br')
		).not.toHaveLength(0);
		expect(getAppSetting().typing).toMatchObject({
			practiceMode: 'words',
			practiceWords: 25,
		});
	});

	it('saves the whole text when the length on is turned off', async () => {
		const user = userEvent.setup();
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { practiceMode: 'words', practiceWords: 25 } })
		);
		renderAt('/?kind=practice&id=7&words=25');

		await pickIn(user, en.TYPING.WORDS_CHOICE, '25');

		await waitFor(() =>
			expect(getAppSetting().typing.practiceMode).toBe('whole')
		);
	});
});

describe('HomePage, the row above the text (plan 11g-3a)', () => {
	it("draws the row in the header's bar, and the text's line above the text (owner, 0.7.1)", () => {
		renderAt('/?kind=practice&id=3');

		const bar = document.querySelector<HTMLElement>('[data-page-bar]')!;
		expect(bar).toContainElement(kindDropdown());
		const main = screen.getByRole('main');
		const line = within(main).getByText(en.TYPING.KIND_PRACTICE_HINT);
		expect(
			line.compareDocumentPosition(screen.getByRole('textbox')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it("shows the text's kind: Practice for a Practice text, News for an article", async () => {
		serve({ status: 200 });
		renderAt('/?kind=practice&id=3');
		expect(kindDropdown()).toHaveTextContent(en.TYPING.KIND_PRACTICE);
		expect(kindDropdown()).toHaveAccessibleDescription(
			en.TYPING.KIND_PRACTICE_HINT
		);
		cleanup();

		renderAt(ARTICLE_ADDRESS);
		expect(kindDropdown()).toHaveTextContent(en.TYPING.KIND_ARTICLE);
	});

	it('shows the kind asked for while it loads, and when it is not found', () => {
		serve('hold');
		renderAt('/?kind=article&id=..');

		expect(kindDropdown()).toHaveTextContent(en.TYPING.KIND_ARTICLE);
	});

	it('types a random article once News is chosen, its id written in', async () => {
		const user = userEvent.setup();
		const received = serve({ status: 200 });
		const { address, drawnText } = renderAt('/?kind=practice&id=3');

		await chooseKind(user, en.TYPING.KIND_ARTICLE);

		await waitFor(() =>
			expect(address()).toBe(`?kind=article&id=${RANDOM._id}`)
		);
		await waitFor(() => expect(drawnText()).toContain(RANDOM.paragraphs[0]));
		expect(new URL(received[0].url).pathname).toBe('/api/articles/random');
		expect(kindDropdown()).toHaveTextContent(en.TYPING.KIND_ARTICLE);
		await waitFor(() => expect(kindDropdown()).toHaveFocus());
	});

	it('types a Practice text not seen yet once Practice is chosen', async () => {
		const user = userEvent.setup();
		serve({ status: 200 });
		const { address, drawnText } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		await chooseKind(user, en.TYPING.KIND_PRACTICE);

		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));
		expect(drawnText()).toContain(FIRST.en[0].text);
	});

	it('gives another text of the kind with New Text, mid-run at once (10c)', async () => {
		const user = userEvent.setup();
		const { address, drawnText } = renderAt('/');
		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));
		insert(screen.getByRole('textbox'), FIRST.en[0].text[0]);

		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(newText).toHaveAttribute('href', '/?kind=practice');
		await user.click(newText);

		// the first is seen: the next one, a new run from its start
		await waitFor(() => expect(address()).toBe('?kind=practice&id=2'));
		expect(drawnText()).toContain(PRACTICE_TEXTS[1].segments.en[0].text);
		expect(document.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-pending'
		);
	});

	it('gives a random article with New Text on an article, the one typed left out', async () => {
		const user = userEvent.setup();
		const received = serve({ status: 200 });
		const { address } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		await user.click(screen.getByRole('link', { name: en.TYPING.NEW_TEXT }));

		await waitFor(() =>
			expect(address()).toBe(`?kind=article&id=${RANDOM._id}`)
		);
		const random = received.find((r) => r.url.includes('/random'))!;
		expect(new URL(random.url).searchParams.get('exclude')).toBe(ARTICLE_ID);
	});

	it('puts focus back on New Text once the random article comes (owner, 0.7.1)', async () => {
		const user = userEvent.setup();
		serve({ status: 200 });
		const { address } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');

		await user.click(screen.getByRole('link', { name: en.TYPING.NEW_TEXT }));

		// the run leaves while the article loads, New Text with it: once the
		// new one is drawn, focus is on its New Text, to press it again
		await waitFor(() =>
			expect(address()).toBe(`?kind=article&id=${RANDOM._id}`)
		);
		await waitFor(() =>
			expect(
				screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
			).toHaveFocus()
		);
	});

	it('links New Text to the French address on the French page', async () => {
		await i18n.changeLanguage('fr');
		renderAt('/fr/?kind=practice&id=3');

		expect(
			screen.getByRole('link', { name: fr.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/fr/?kind=practice');
	});

	it('puts New Text under the text, after Restart (owner, 0.7.1)', () => {
		renderAt('/?kind=practice&id=3');

		const field = screen.getByRole('textbox');
		const restart = screen.getByRole('button', { name: en.TYPING.RESTART });
		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		// after the field and Restart in the page's order: Tab from the
		// field reaches Restart, then New Text
		expect(
			field.compareDocumentPosition(restart) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			restart.compareDocumentPosition(newText) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(newText.parentElement).toBe(restart.parentElement);
	});

	it('keeps the search with New Text', () => {
		renderAt('/?kind=practice&id=1&q=cat');

		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=practice&q=cat');
	});
});

describe('HomePage, the search (plan 11g-3b)', () => {
	/** The typing field. */
	const typingField = () =>
		screen.getByRole('textbox', { name: en.TYPING.INPUT_LABEL });

	/** A fetch that has no article matching anything. */
	const noArticleMatches = () =>
		vi
			.spyOn(globalThis, 'fetch')
			.mockImplementation(
				async () =>
					new Response(
						JSON.stringify({ error: 'No matching article', code: 'NO_MATCH' }),
						{ status: 404, headers: { 'Content-Type': 'application/json' } }
					)
			);

	it('types a Practice text holding the search, focus in the text (owner, 11g: 3a)', async () => {
		const user = userEvent.setup();
		const [found] = PRACTICE_TEXTS.filter(({ segments }) =>
			matchesSearch(segments.en, 'umbrella', 'en')
		);
		const { address, drawnText } = renderAt('/?kind=practice&id=1');

		await user.type(
			screen.getByRole('searchbox', { name: en.TYPING.SEARCH_PRACTICE }),
			'umbrella{Enter}'
		);

		await waitFor(() =>
			expect(address()).toBe(`?kind=practice&id=${found.id}&q=umbrella`)
		);
		expect(drawnText()).toContain(found.segments.en[0].text);
		await waitFor(() => expect(typingField()).toHaveFocus());
	});

	it('says no Practice text matches, with a link that clears the search (4a)', async () => {
		const user = userEvent.setup();
		const { status, address } = renderAt('/?kind=practice&q=zzzz');

		expect(status()).toHaveTextContent(
			en.TYPING.NO_MATCH_PRACTICE.replace('{{search}}', 'zzzz')
		);
		const clear = screen.getByRole('link', { name: en.TYPING.SEARCH_CLEAR });
		expect(clear).toHaveAttribute('href', '/?kind=practice');
		await user.click(clear);

		await waitFor(() => expect(address()).toBe('?kind=practice&id=1'));
	});

	it('searches the news through the backend, the match typed, focus in the text', async () => {
		const user = userEvent.setup();
		const received = serve({ status: 200 });
		const { address } = renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox', { name: en.TYPING.INPUT_LABEL });

		await user.type(
			screen.getByRole('searchbox', { name: en.TYPING.SEARCH_ARTICLE }),
			'dog{Enter}'
		);

		await waitFor(() =>
			expect(address()).toBe(`?kind=article&id=${RANDOM._id}&q=dog`)
		);
		const random = received.find((r) => r.url.includes('/random'))!;
		expect(new URL(random.url).searchParams.get('q')).toBe('dog');
		await waitFor(() => expect(typingField()).toHaveFocus());
	});

	it('says no article matches, the search kept in its field (4a)', async () => {
		noArticleMatches();
		const { status } = renderAt('/?kind=article&q=zzzz');

		await waitFor(() =>
			expect(status()).toHaveTextContent(
				en.TYPING.NO_MATCH_ARTICLE.replace('{{search}}', 'zzzz')
			)
		);
		expect(
			screen.getByRole('searchbox', { name: en.TYPING.SEARCH_ARTICLE })
		).toHaveValue('zzzz');
		expect(
			screen.getByRole('link', { name: en.TYPING.SEARCH_CLEAR })
		).toHaveAttribute('href', '/?kind=article');
	});

	it('writes the French no-match with its spaces, on the French page', async () => {
		await i18n.changeLanguage('fr');
		const { status } = renderAt('/fr/?kind=practice&q=zzzz');

		expect(status().textContent).toContain(
			fr.TYPING.NO_MATCH_PRACTICE.replace('{{search}}', 'zzzz')
		);
		expect(
			screen.getByRole('link', { name: fr.TYPING.SEARCH_CLEAR })
		).toHaveAttribute('href', '/fr/?kind=practice');
	});

	it('keeps the search for Next: another match', async () => {
		const { container, address } = renderAt('/?kind=practice&q=the');
		await waitFor(() => expect(address()).toMatch(/&q=the$/));

		typeToTheEnd(container);

		expect(
			await screen.findByRole('link', { name: en.TYPING.NEXT })
		).toHaveAttribute('href', '/?kind=practice&q=the');
	});

	it('keeps the search when News is chosen: the news searched for it (3a)', async () => {
		const user = userEvent.setup();
		const received = serve({ status: 200 });
		renderAt('/?kind=practice&q=dog');
		// no Practice text has the word: the no-match message
		expect(screen.getByRole('status')).toHaveTextContent(
			en.TYPING.NO_MATCH_PRACTICE.replace('{{search}}', 'dog')
		);

		await chooseKind(user, en.TYPING.KIND_ARTICLE);

		await waitFor(() =>
			expect(received.some((r) => r.url.includes('/random'))).toBe(true)
		);
		const random = received.find((r) => r.url.includes('/random'))!;
		expect(new URL(random.url).searchParams.get('q')).toBe('dog');
	});
});

// Quotes (plan 12.5b): an original line by a made-up author (plan §5.4)

const QUOTE_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const QUOTE_ADDRESS = `/?kind=quote&id=${QUOTE_ID}`;

/** The quote as the backend sends it. */
const QUOTE: QuoteDTO = {
	_id: QUOTE_ID,
	text: 'The cat keeps its own hours.',
	author: 'Mara Quill',
	work_title: 'Notes from the Third Floor',
	year: 1911,
	lang: 'en',
	tags: [],
	length: 'short',
};

/**
 * Replaces fetch for the quote routes: the random route gives `QUOTE`, or
 * none left; the quote by its id each answer in turn.
 *
 * @param answers - The quote route's answers (`QUOTE` by default), or
 *   `'hold'` for one still on its way.
 * @returns The requests, in order.
 */
function serveQuote(
	...answers: ({ status: number; body?: unknown } | 'hold')[]
): Request[] {
	const received: Request[] = [];
	let asked = 0;
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		const url = new URL(request.url);
		if (url.pathname === '/api/typing/quotes/random') {
			return url.searchParams.has('q')
				? json(404, { error: 'No matching text', code: 'NO_MATCH' })
				: json(200, { quotes: [QUOTE] });
		}
		asked += 1;
		const answer = answers[Math.min(asked, answers.length) - 1];
		if (answer === 'hold') return new Promise<Response>(() => {});
		return json(answer.status, answer.body ?? QUOTE);
	});
	return received;
}

describe('HomePage, quotes (plan 12.5b)', () => {
	it("types the quote the address names, its credit in the text's line, no link", async () => {
		serveQuote({ status: 200 });
		const { drawnText } = renderAt(QUOTE_ADDRESS);

		await screen.findByRole('textbox');

		expect(drawnText()).toBe(QUOTE.text);
		expect(
			screen.getByText('Notes from the Third Floor').closest('p')
		).toHaveTextContent('Mara Quill, Notes from the Third Floor (1911)');
		expect(screen.queryByRole('link', { name: /Mara Quill/ })).toBeNull();
		// the row shows the kind
		expect(
			screen.getByRole('combobox', { name: en.TYPING.KIND })
		).toHaveTextContent(en.TYPING.KIND_QUOTE);
	});

	it('picks a random quote for an address with none, and writes it in', async () => {
		serveQuote({ status: 200 });
		const { drawnText, address } = renderAt('/?kind=quote');

		await screen.findByRole('textbox');

		expect(drawnText()).toBe(QUOTE.text);
		expect(address()).toBe(`?kind=quote&id=${QUOTE_ID}`);
	});

	it("says it is loading the quote, in the text's place", async () => {
		serveQuote('hold');
		const { status } = renderAt(QUOTE_ADDRESS);

		await act(async () => {});

		expect(status()).toHaveTextContent(en.TYPING.QUOTE_LOADING);
	});

	it("says a quote the backend doesn't have wasn't found, with a way out", async () => {
		serveQuote({
			status: 404,
			body: { error: 'Quote not found', code: 'QUOTE_NOT_FOUND' },
		});
		const { status } = renderAt(QUOTE_ADDRESS);

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.QUOTE_NOT_FOUND)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.TYPE_SOMETHING_ELSE })
		).toHaveAttribute('href', '/');
	});

	it('says no quote matches a search with none, and clears it', async () => {
		serveQuote({ status: 200 });
		const { status } = renderAt('/?kind=quote&q=zzzz');

		await waitFor(() =>
			expect(status()).toHaveTextContent(
				en.TYPING.NO_MATCH_QUOTE.replace('{{search}}', 'zzzz')
			)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.SEARCH_CLEAR })
		).toHaveAttribute('href', '/?kind=quote');
	});

	it('says a quote failed to load, with Try Again and a Practice text', async () => {
		serveQuote({ status: 500, body: { error: 'Internal server error' } });
		const { status } = renderAt(QUOTE_ADDRESS);

		await screen.findByRole('link', { name: en.TYPING.TYPE_PRACTICE });

		expect(status()).toHaveTextContent(
			`${en.TYPING.QUOTE_LOAD_ERROR} ${en.TYPING.TYPE_PRACTICE}`
		);
		expect(
			screen.getByRole('button', { name: en.COMMON.RETRY })
		).toBeInTheDocument();
	});

	it('offers another random quote as New Text, the search kept', async () => {
		serveQuote({ status: 200 });
		renderAt(`${QUOTE_ADDRESS}&q=cat`);

		await screen.findByRole('textbox');

		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=quote&q=cat');
	});
});

// Prose and Poems (plan 12.5c): original lines by made-up authors (plan
// §5.4). A prose work of two passages, and a poem of two stanzas.

const PROSE_WORK = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b';
const PROSE_FIRST = 'a7b8c9d0-e1f2-4a3b-8c4d-5e6f7a8b9c0d';
const PROSE_SECOND = 'b8c9d0e1-f2a3-4b4c-9d5e-6f7a8b9c0d1e';
const POEM_ID = 'c9d0e1f2-a3b4-4c5d-8e6f-7a8b9c0d1e2f';
const POEM_ADDRESS = `/?kind=poem&id=${POEM_ID}`;

/** The prose work's passages, then the poem, as the backend sends them. */
const LIBRARY: PassageDetailDTO[] = [
	{
		_id: PROSE_FIRST,
		work_id: PROSE_WORK,
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		lang: 'en',
		position: 1,
		length: 'short',
		paragraphs: ['The cat wakes first.'],
		year: 1911,
	},
	{
		_id: PROSE_SECOND,
		work_id: PROSE_WORK,
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		lang: 'en',
		position: 2,
		length: 'short',
		paragraphs: ['The cat naps at noon.'],
		year: 1911,
	},
	{
		_id: POEM_ID,
		work_id: 'd0e1f2a3-b4c5-4d6e-9f7a-8b9c0d1e2f3a',
		work_title: 'Small Hours',
		author: 'Jules Arden',
		form: 'poem',
		lang: 'en',
		title: 'The Kettle',
		position: 1,
		length: 'short',
		paragraphs: ['The kettle sings,\nThe cat replies.', 'Nobody asks.'],
		year: 1908,
	},
];

/**
 * Replaces fetch for the library's routes: the random route gives the
 * kind's first passage (of the length asked, 12.5d), or none left for a
 * search or a length none has; a work's list its
 * passages by position; a passage by its id each answer in turn, then the
 * passage itself (404 for one the library hasn't).
 *
 * @param answers - The answers by id before the library's own, or
 *   `'hold'` for one still on its way.
 * @returns The requests, in order.
 */
function servePassages(
	...answers: ({ status: number; body?: unknown } | 'hold')[]
): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		const url = new URL(request.url);
		if (url.pathname === '/api/typing/passages/random') {
			const form = url.searchParams.get('form');
			const length = url.searchParams.get('length');
			const found = LIBRARY.find(
				(passage) =>
					passage.form === form && (!length || passage.length === length)
			);
			return url.searchParams.has('q') || !found
				? json(404, { error: 'No matching text', code: 'NO_MATCH' })
				: json(200, { passages: [found] });
		}
		if (url.pathname === '/api/typing/passages') {
			const work = LIBRARY.filter(
				({ work_id }) => work_id === url.searchParams.get('workId')
			);
			return json(200, {
				passages: work.map(({ paragraphs, ...info }) => ({
					...info,
					excerpt: paragraphs[0],
				})),
				count: work.length,
			});
		}
		const answer = answers.shift();
		if (answer === 'hold') return new Promise<Response>(() => {});
		if (answer) return json(answer.status, answer.body);
		const passage = LIBRARY.find(
			({ _id }) => _id === url.pathname.split('/').pop()
		);
		return passage
			? json(200, passage)
			: json(404, { error: 'Passage not found', code: 'PASSAGE_NOT_FOUND' });
	});
	return received;
}

describe('HomePage, Prose and Poems (plan 12.5c)', () => {
	it("types the poem the address names, line by line, its credit in the text's line", async () => {
		servePassages();
		const { drawnText } = renderAt(POEM_ADDRESS);

		await screen.findByRole('textbox');

		// each line's end a space by default since 12.9 (Enter still taken
		// there), the line still ending where the poem's does: a break
		// after each of its first two lines
		expect(drawnText()).toBe('The kettle sings, The cat replies. Nobody asks.');
		expect(document.querySelectorAll('main [data-index] + br')).toHaveLength(2);
		expect(screen.getByText('Small Hours').closest('p')).toHaveTextContent(
			'Jules Arden, “The Kettle”, Small Hours (1908)'
		);
		expect(
			screen.getByRole('combobox', { name: en.TYPING.KIND })
		).toHaveTextContent(en.TYPING.KIND_POEM);
	});

	it('picks a random prose passage for an address with none, and writes it in', async () => {
		servePassages();
		const { drawnText, address } = renderAt('/?kind=prose');

		await screen.findByRole('textbox');

		expect(drawnText()).toBe('The cat wakes first.');
		expect(address()).toBe(`?kind=prose&id=${PROSE_FIRST}`);
	});

	it("goes Next to the work's next passage, then to a random one after its last (owner, 12.5c: 2a)", async () => {
		servePassages();
		const first = renderAt(`/?kind=prose&id=${PROSE_FIRST}`);
		await screen.findByRole('textbox');
		typeToTheEnd(first.container);

		await waitFor(() =>
			expect(
				screen.getByRole('link', { name: en.TYPING.NEXT })
			).toHaveAttribute('href', `/?kind=prose&id=${PROSE_SECOND}`)
		);
		first.unmount();

		const second = renderAt(`/?kind=prose&id=${PROSE_SECOND}`);
		await screen.findByRole('textbox');
		typeToTheEnd(second.container);

		expect(
			await screen.findByRole('link', { name: en.TYPING.NEXT })
		).toHaveAttribute('href', '/?kind=prose');
	});

	it("says it is loading the passage, in the text's place, in its kind's words", async () => {
		servePassages('hold');
		const { status } = renderAt(`/?kind=prose&id=${PROSE_FIRST}`);

		await act(async () => {});

		expect(status()).toHaveTextContent(en.TYPING.PROSE_LOADING);
	});

	it("says a poem the backend doesn't have wasn't found, with a way out", async () => {
		servePassages();
		const { status } = renderAt(`/?kind=poem&id=${QUOTE_ID}`);

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.POEM_NOT_FOUND)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.TYPE_SOMETHING_ELSE })
		).toHaveAttribute('href', '/');
	});

	it('says no passage matches a search with none, and clears it', async () => {
		servePassages();
		const { status } = renderAt('/?kind=prose&q=zzzz');

		await waitFor(() =>
			expect(status()).toHaveTextContent(
				en.TYPING.NO_MATCH_PROSE.replace('{{search}}', 'zzzz')
			)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.SEARCH_CLEAR })
		).toHaveAttribute('href', '/?kind=prose');
	});

	it('says a poem failed to load, with Try Again and a Practice text', async () => {
		servePassages({ status: 500, body: { error: 'Internal server error' } });
		const { status } = renderAt(POEM_ADDRESS);

		await screen.findByRole('link', { name: en.TYPING.TYPE_PRACTICE });

		expect(status()).toHaveTextContent(
			`${en.TYPING.POEM_LOAD_ERROR} ${en.TYPING.TYPE_PRACTICE}`
		);
	});

	it('offers another random poem as New Text, the search kept', async () => {
		servePassages();
		renderAt(`${POEM_ADDRESS}&q=cat`);

		await screen.findByRole('textbox');

		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=poem&q=cat');
	});
});

/**
 * Saves the length chosen for quotes and passages, as the settings do.
 *
 * @param lengthBand - Short, medium, long or any.
 */
const chooseLength = (lengthBand: string) =>
	localStorage.setItem(APP_SETTING, JSON.stringify({ typing: { lengthBand } }));

describe('HomePage, a length chosen in the settings (plan 12.5d)', () => {
	it('asks for a random poem of that length; one the address names is typed as it is (owner, 12.5d: 2b)', async () => {
		chooseLength('short');
		const received = servePassages();
		const random = renderAt('/?kind=poem');
		await screen.findByRole('textbox');

		const asked = received
			.map(({ url }) => new URL(url))
			.find(({ pathname }) => pathname.endsWith('/random'))!;
		expect(asked.searchParams.get('length')).toBe('short');
		random.unmount();

		chooseLength('long');
		const named = renderAt(POEM_ADDRESS);
		await screen.findByRole('textbox');
		expect(named.drawnText()).toContain('The kettle sings,');
	});

	it('says no poem is of that length; Any Length sets Any and brings one (owner, 12.5d: 3a)', async () => {
		chooseLength('long');
		servePassages();
		const { status, drawnText } = renderAt('/?kind=poem');

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.NO_LENGTH_POEM)
		);
		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION })
		);

		await screen.findByRole('textbox');
		expect(drawnText()).toContain('The kettle sings,');
		expect(
			JSON.parse(localStorage.getItem(APP_SETTING)!).typing.lengthBand
		).toBe('any');
	});

	it("says the search's no match with a length too, with both ways out", async () => {
		chooseLength('long');
		servePassages();
		const { status } = renderAt('/?kind=poem&q=zzzz');

		await waitFor(() =>
			expect(status()).toHaveTextContent(
				en.TYPING.NO_MATCH_POEM.replace('{{search}}', 'zzzz')
			)
		);
		expect(
			screen.getByRole('link', { name: en.TYPING.SEARCH_CLEAR })
		).toHaveAttribute('href', '/?kind=poem');
		expect(
			screen.getByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION })
		).toBeInTheDocument();
	});

	it('offers no Any Length when the length is Any', async () => {
		servePassages();
		const { status } = renderAt('/?kind=poem&q=zzzz');

		await waitFor(() =>
			expect(status()).toHaveTextContent(
				en.TYPING.NO_MATCH_POEM.replace('{{search}}', 'zzzz')
			)
		);
		expect(
			screen.queryByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION })
		).toBeNull();
	});
});

/**
 * Picks a length in the toolbar's Length choice: opened, then the length.
 *
 * @param name - The length's name.
 */
async function pickLength(name: string) {
	const group = screen.getByRole('group', { name: en.TYPING.SETTING_LENGTH });
	await userEvent.click(within(group).getByRole('button', { expanded: false }));
	await userEvent.click(within(group).getByRole('button', { name }));
}

describe('HomePage, the length in the toolbar (owner, 12.13)', () => {
	it('offers the length on Quotes, Prose and Poems, Any shown; none on Practice or News', async () => {
		const lengthShown = () =>
			screen.queryByRole('button', {
				name: `${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_ANY}`,
			});
		servePassages();
		for (const kind of ['poem', 'prose']) {
			const { unmount } = renderAt(`/?kind=${kind}`);
			await screen.findByRole('textbox');
			expect(lengthShown()).toBeInTheDocument();
			unmount();
		}
		serveQuote();
		const quote = renderAt('/?kind=quote');
		await screen.findByRole('textbox');
		expect(lengthShown()).toBeInTheDocument();
		quote.unmount();

		const practice = renderAt('/?kind=practice&id=1');
		expect(
			screen.queryByRole('group', { name: en.TYPING.SETTING_LENGTH })
		).not.toBeInTheDocument();
		practice.unmount();
		serve({ status: 200 });
		renderAt(ARTICLE_ADDRESS);
		await screen.findByRole('textbox');
		expect(
			screen.queryByRole('group', { name: en.TYPING.SETTING_LENGTH })
		).not.toBeInTheDocument();
	});

	it('a length picked asks at once for a random poem of it, in place of the one the address names (owner, 12.13: "A new text at once")', async () => {
		const received = servePassages();
		const { address, drawnText } = renderAt(POEM_ADDRESS);
		await screen.findByRole('textbox');
		expect(received.some(({ url }) => url.includes('/random'))).toBe(false);

		await pickLength(en.TYPING.LENGTH_SHORT);

		await waitFor(() =>
			expect(
				received
					.map(({ url }) => new URL(url))
					.find(({ pathname }) => pathname.endsWith('/random'))
					?.searchParams.get('length')
			).toBe('short')
		);
		expect(getAppSetting().typing.lengthBand).toBe('short');
		// the random one written in, typed
		await waitFor(() => expect(address()).toBe(`?kind=poem&id=${POEM_ID}`));
		await screen.findByRole('textbox');
		expect(drawnText()).toContain('The kettle sings,');
	});

	it('a length no poem has: says so, with Any Length (owner, 12.5d: 3a)', async () => {
		servePassages();
		const { status } = renderAt(POEM_ADDRESS);
		await screen.findByRole('textbox');

		await pickLength(en.TYPING.LENGTH_LONG);

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.NO_LENGTH_POEM)
		);
		expect(
			screen.getByRole('button', { name: en.TYPING.LENGTH_ANY_ACTION })
		).toBeInTheDocument();
	});
});

/** The backend's two lessons (plan 12.5e), in its order. */
const BACKEND_DRILLS: DrillDTO[] = [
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
function serveDrills(answer: 'ok' | 'fail' | 'hold' = 'ok'): Request[] {
	const received: Request[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		received.push(request);
		if (answer === 'hold') return new Promise<Response>(() => {});
		return new Response(
			JSON.stringify(
				answer === 'ok'
					? {
							drills: BACKEND_DRILLS.map((lesson, index) => ({
								...lesson,
								position: index + 1,
							})),
						}
					: { error: 'Internal server error', code: 'INTERNAL_ERROR' }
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
 * A lesson as the surface draws it: its paragraphs, a space between them
 * (where a line ends, the default since 12.9; ↵ with Enter chosen).
 *
 * @param paragraphs - The lesson's paragraphs.
 * @returns The text drawn.
 */
const drawnLesson = (paragraphs: readonly string[]) => paragraphs.join(' ');

/** The lesson's dropdown (plan 12.5e: owner, 1a). */
const lessonDropdown = () =>
	screen.getByRole('combobox', { name: en.TYPING.LESSON });

describe('HomePage, drills (plan 12.5e)', () => {
	it('types lesson 1 as written once Drills is chosen, its number written in, the lesson in its dropdown (owner, 12.5e: 1a, 2a)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt('/?kind=practice&id=3');

		await chooseKind(user, en.TYPING.KIND_DRILL);

		await waitFor(() => expect(address()).toBe('?kind=drill&id=1'));
		await waitFor(() =>
			expect(drawnText()).toBe(drawnLesson(DRILL_LESSONS[0].paragraphs))
		);
		expect(lessonDropdown()).toHaveTextContent(
			`1. ${DRILL_LESSONS[0].title.en}`
		);
		// one line, no break between its paragraphs, as a random test (owner,
		// 12.13c-3: "lets just have them be continuous")
		expect(document.querySelectorAll('main [data-index] + br')).toHaveLength(0);
		// the kind's description in the text's line (the list closing holds it
		// too); no search for drills
		expect(
			screen.getByText(en.TYPING.KIND_DRILL_HINT, { selector: 'p' })
		).toBeVisible();
		expect(screen.queryByRole('search')).not.toBeInTheDocument();
	});

	it("types the lesson chosen in its dropdown, numbered after the twenty for the backend's", async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt('/?kind=drill&id=1');
		await screen.findByRole('textbox');

		await user.click(lessonDropdown());
		const options = await screen.findAllByRole('option');
		expect(options).toHaveLength(22);
		expect(options[20]).toHaveTextContent('21. Round brackets');
		await user.click(
			screen.getByRole('option', { name: `7. ${DRILL_LESSONS[6].title.en}` })
		);

		await waitFor(() => expect(address()).toBe('?kind=drill&id=7'));
		expect(drawnText()).toBe(drawnLesson(DRILL_LESSONS[6].paragraphs));
	});

	it('goes to the next lesson with New Text mid-run, and with Next after the finish (owner, 12.5e: 3a)', async () => {
		serveDrills();
		const { container } = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');

		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=drill&id=8');

		typeToTheEnd(container);

		expect(
			await screen.findByRole('link', { name: en.TYPING.NEXT })
		).toHaveAttribute('href', '/?kind=drill&id=8');
	});

	it("goes from lesson 20 to the backend's first, and from its last back to lesson 1 (owner, 12.5e: 4a)", async () => {
		serveDrills();
		const twentieth = renderAt('/?kind=drill&id=20');
		await waitFor(() =>
			expect(
				screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
			).toHaveAttribute('href', `/?kind=drill&id=${BACKEND_DRILLS[0]._id}`)
		);
		twentieth.unmount();

		const { drawnText } = renderAt(`/?kind=drill&id=${BACKEND_DRILLS[1]._id}`);
		await screen.findByRole('textbox');
		expect(drawnText()).toBe(drawnLesson(BACKEND_DRILLS[1].paragraphs));
		expect(lessonDropdown()).toHaveTextContent('22. Plus and equals');
		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=drill&id=1');
	});

	it("says a backend lesson is loading, in the text's place, the dropdown waiting for it", async () => {
		serveDrills('hold');
		const { status } = renderAt(`/?kind=drill&id=${BACKEND_DRILLS[0]._id}`);

		await waitFor(() =>
			expect(status()).toHaveTextContent(en.TYPING.DRILL_LOADING)
		);
		expect(lessonDropdown()).toHaveTextContent(en.TYPING.LESSON);
	});

	it('says a backend lesson failed to load, with Try Again and a Practice text', async () => {
		serveDrills('fail');
		const { status } = renderAt(`/?kind=drill&id=${BACKEND_DRILLS[0]._id}`);

		await screen.findByRole('link', { name: en.TYPING.TYPE_PRACTICE });

		expect(status()).toHaveTextContent(
			`${en.TYPING.DRILL_LOAD_ERROR} ${en.TYPING.TYPE_PRACTICE}`
		);
		expect(
			screen.getByRole('button', { name: en.COMMON.RETRY })
		).toBeInTheDocument();
	});

	it("says a lesson that is none wasn't found, with a way out", async () => {
		serveDrills();
		const past = renderAt('/?kind=drill&id=21');
		await waitFor(() =>
			expect(past.status()).toHaveTextContent(
				`${en.TYPING.DRILL_NOT_FOUND} ${en.TYPING.TYPE_SOMETHING_ELSE}`
			)
		);
		past.unmount();

		const malformed = renderAt('/?kind=drill&id=07');
		expect(malformed.status()).toHaveTextContent(en.TYPING.DRILL_NOT_FOUND);
	});

	it('leaves the search behind for Drills, which has none', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { address } = renderAt('/?kind=practice&q=cat');
		await screen.findByRole('textbox');

		await chooseKind(user, en.TYPING.KIND_DRILL);

		await waitFor(() => expect(address()).toBe('?kind=drill&id=1'));
	});

	it("keeps the run through a language switch mid-run: a lesson's keys are the same in every language", async () => {
		serveDrills();
		renderAt('/?kind=drill&id=7');
		const field = await screen.findByRole('textbox');
		insert(field, 'x');

		await act(() => i18n.changeLanguage('fr'));

		expect(document.querySelector('[data-index="0"]')).not.toHaveClass(
			'text-typing-pending'
		);
		expect(
			screen.getByRole('combobox', { name: fr.TYPING.LESSON })
		).toHaveTextContent(`7. ${DRILL_LESSONS[6].title.fr}`);
	});
});

/**
 * A drill's group of lengths in the toolbar (12.13c): Chunks or Seconds.
 *
 * @param name - The group's name.
 * @returns The group.
 */
const drillGroup = (name: string) => screen.getByRole('group', { name });

/**
 * Picks how the lesson is typed in the toolbar (12.13c): a group's
 * length, the group opened first.
 *
 * @param user - The test's user.
 * @param group - The group's name: Chunks or Seconds.
 * @param length - The length, as its button reads: `'25'`.
 */
async function pickDrillLength(
	user: ReturnType<typeof userEvent.setup>,
	group: string,
	length: string
) {
	const choice = drillGroup(group);
	await user.click(within(choice).getByRole('button', { expanded: false }));
	await user.click(within(choice).getByRole('button', { name: length }));
}

/**
 * The seed in a random test's address.
 *
 * @param query - The address's query.
 * @returns The seed, or `null` for none.
 */
const seedIn = (query: string | null) => {
	const seed = new URLSearchParams(query ?? '').get('seed');
	return seed === null ? null : Number(seed);
};

describe('HomePage, a random test of chunks (plan 12.5f)', () => {
	it('types a test of 25 chunks once chosen in the toolbar, its seed written in (owner, 12.13c; 12.5f: 1a)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');
		// in the header's bar (the row where it fits; jsdom measures
		// nothing), the lesson as written: Chunks with its name alone
		expect(document.querySelector('[data-page-bar]')).toContainElement(
			drillGroup(en.TYPING.CHUNKS)
		);
		expect(
			within(drillGroup(en.TYPING.CHUNKS)).getByRole('button')
		).toHaveAccessibleName(en.TYPING.CHUNKS);

		await pickDrillLength(user, en.TYPING.CHUNKS, '25');

		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=drill&id=7&chunks=25&seed=\d+$/)
		);
		const seed = seedIn(address())!;
		// one line of chunks: no line's end to type
		expect(drawnText()).toBe(drillText(DRILL_LESSONS[6], seed, 25));
		expect(
			within(drillGroup(en.TYPING.CHUNKS)).getByRole('button')
		).toHaveAccessibleName(`${en.TYPING.CHUNKS} 25`);
	});

	it('starts the same test again with Restart, and a new one with New Text (12.4c: 5a)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt(
			'/?kind=drill&id=7&chunks=25&seed=482193'
		);
		const field = await screen.findByRole('textbox');
		const test = drillText(DRILL_LESSONS[6], 482193, 25);
		expect(drawnText()).toBe(test);
		insert(field, 'x');

		await user.click(screen.getByRole('button', { name: en.TYPING.RESTART }));

		expect(drawnText()).toBe(test);
		expect(document.querySelector('[data-index="0"]')).toHaveClass(
			'text-typing-pending'
		);

		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(newText).toHaveAttribute('href', '/?kind=drill&id=7&chunks=25');
		await user.click(newText);

		await waitFor(() => expect(seedIn(address())).not.toBeNull());
		const seed = seedIn(address())!;
		expect(seed).not.toBe(482193);
		expect(drawnText()).toBe(drillText(DRILL_LESSONS[6], seed, 25));
	});

	it('goes Next to a new test of the same lesson after the finish (owner, 12.5f: 2a)', async () => {
		serveDrills();
		const { container } = renderAt('/?kind=drill&id=7&chunks=10&seed=5');
		await screen.findByRole('textbox');

		typeToTheEnd(container);

		expect(
			await screen.findByRole('link', { name: en.TYPING.NEXT })
		).toHaveAttribute('href', '/?kind=drill&id=7&chunks=10');
	});

	it("keeps the test's length when another lesson is chosen, with a new seed (owner, 12.5f: 3a)", async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt(
			'/?kind=drill&id=7&chunks=25&seed=5'
		);
		await screen.findByRole('textbox');

		await user.click(lessonDropdown());
		await user.click(
			await screen.findByRole('option', {
				name: `8. ${DRILL_LESSONS[7].title.en}`,
			})
		);

		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=drill&id=8&chunks=25&seed=\d+$/)
		);
		expect(drawnText()).toBe(
			drillText(DRILL_LESSONS[7], seedIn(address())!, 25)
		);
	});

	it('counts chunks, not words, under a drill, as written or a test (owner, 12.5f)', async () => {
		/**
		 * The line under the text, by how its count starts (its own text: the
		 * dot between the counts is an element of its own).
		 *
		 * @param count - E.g. `'25 chunks'`.
		 * @returns The line.
		 */
		const lineStarting = (count: string) =>
			screen.getByText(new RegExp(`^${count}`));
		const chunks = (count: number) =>
			en.TYPING.CHUNK_COUNT_other.replace('{{count, number}}', String(count));
		serveDrills();
		const test = renderAt('/?kind=drill&id=7&chunks=25&seed=482193');
		await screen.findByRole('textbox');
		expect(lineStarting(chunks(25))).toHaveTextContent(/characters$/);
		test.unmount();

		// the lesson as written: its groups, a paragraph's end between them
		const written = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');
		const groups = DRILL_LESSONS[6].paragraphs.join(' ').split(' ').length;
		expect(lineStarting(chunks(groups))).toHaveTextContent(/characters$/);
		written.unmount();

		// a Practice text still counts words
		renderAt('/?kind=practice&id=1');
		expect(lineStarting('\\d+ words')).toHaveTextContent(/characters$/);
	});

	it('goes back to the lesson as written when its count is pressed again (owner, 12.13c-2)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt(
			'/?kind=drill&id=7&chunks=25&seed=5'
		);
		await screen.findByRole('textbox');

		await pickDrillLength(user, en.TYPING.CHUNKS, '25');

		await waitFor(() => expect(address()).toBe('?kind=drill&id=7'));
		expect(drawnText()).toBe(drawnLesson(DRILL_LESSONS[6].paragraphs));
	});
});

describe('HomePage, a timed test (plan 12.5g)', () => {
	it('types a timed test once chosen, its seed written in, the time left under the text (owner, 12.5g: 1a, 2a)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const { drawnText, address } = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');

		await pickDrillLength(user, en.TYPING.SECONDS, '30');

		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=drill&id=7&time=30&seed=\d+$/)
		);
		const seed = seedIn(address())!;
		expect(drawnText()).toBe(timedDrillText(DRILL_LESSONS[6], seed));
		// the whole time until the first key, where the length was
		expect(
			screen.getByText(en.TYPING.TIME_LEFT).parentElement
		).toHaveTextContent(`${en.TYPING.TIME_LEFT} 0:30`);
		expect(screen.queryByText(/ chunks · /)).not.toBeInTheDocument();
		// Next and New Text: a new timed test of the same lesson
		expect(
			screen.getByRole('link', { name: en.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/?kind=drill&id=7&time=30');
	});
});

describe('HomePage, the last drill choice remembered (plan 12.5h)', () => {
	it('remembers the test chosen, and opens Drills with it the next time (owner, 12.5h: 1a, 2a)', async () => {
		const user = userEvent.setup();
		serveDrills();
		const first = renderAt('/?kind=drill&id=7');
		await screen.findByRole('textbox');

		await pickDrillLength(user, en.TYPING.SECONDS, '30');

		await waitFor(() =>
			expect(getAppSetting().typing).toMatchObject({
				drillMode: 'time',
				drillSeconds: 30,
			})
		);
		first.unmount();

		// another visit: Drills chosen opens lesson 1 with that test
		const { address } = renderAt('/?kind=practice&id=1');
		await chooseKind(user, en.TYPING.KIND_DRILL);
		await waitFor(() =>
			expect(address()).toMatch(/^\?kind=drill&id=1&time=30&seed=\d+$/)
		);
	});

	it("leaves the saved choice as it is for an address with another test, a shared link's (2a)", async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { drillMode: 'chunks', drillChunks: 50 } })
		);
		serveDrills();
		renderAt('/?kind=drill&id=7&time=60&seed=5');
		await screen.findByRole('textbox');
		await act(async () => {});

		expect(getAppSetting().typing).toMatchObject({
			drillMode: 'chunks',
			drillChunks: 50,
			drillSeconds: 30,
		});
	});
});
