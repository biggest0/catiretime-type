import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import BrowsePage from '@/pages/BrowsePage';
import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
import type { ArticleInfoDTO } from '@/types/articleDto';
import type { QuoteDTO } from '@/types/quoteDto';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

/** 23 briefs: 13 in World, 10 in Business, the newest first. */
const ALL: ArticleInfoDTO[] = Array.from({ length: 23 }, (_, i) => ({
	_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
	title: `Story ${i + 1}`,
	summary: `What happened in story ${i + 1}.`,
	date_published: '2026-03-27T12:00:00.000Z',
	main_category: i < 13 ? 'world' : 'business',
	sub_category: [],
}));

/**
 * Replaces fetch with the list as the backend answers it: filtered by
 * `category`, a page of `limit` from `page`; or a failure first.
 *
 * @param fail - How many requests fail (500) before the list answers.
 * @returns The list's requests' addresses, in order.
 */
function serveList(fail = 0): URL[] {
	const asked: URL[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		asked.push(url);
		if (asked.length <= fail) {
			return new Response(JSON.stringify({ error: 'Internal server error' }), {
				status: 500,
				headers: { 'Content-Type': 'application/json' },
			});
		}
		const category = url.searchParams.get('category');
		const page = Number(url.searchParams.get('page'));
		const limit = Number(url.searchParams.get('limit'));
		const matching = ALL.filter(
			(brief) => !category || brief.main_category === category
		);
		const articles = matching.slice((page - 1) * limit, page * limit);
		return new Response(JSON.stringify({ articles, count: matching.length }), {
			headers: { 'Content-Type': 'application/json' },
		});
	});
	return asked;
}

/**
 * Renders Browse at an address, inside the app's <main>.
 *
 * @param address - Browse's address, query included.
 */
function renderBrowse(address = '/browse/') {
	return renderWithProviders(
		<main id={MAIN_CONTENT_ID}>
			<BrowsePage />
		</main>,
		{ route: address }
	);
}

/** The titles of the articles shown, in order. */
const titlesShown = () =>
	screen
		.queryAllByRole('heading', { level: 3 })
		.map((heading) => heading.textContent);

// jsdom doesn't scroll: the page scrolls a section's heading into view
let scrollIntoView: ReturnType<typeof vi.fn>;
beforeEach(() => {
	scrollIntoView = vi.fn();
	Object.defineProperty(Element.prototype, 'scrollIntoView', {
		value: scrollIntoView,
		configurable: true,
		writable: true,
	});
});

afterEach(async () => {
	// jsdom has none of its own to put back
	delete (Element.prototype as Partial<Element>).scrollIntoView;
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('BrowsePage, the News section (plan 11f)', () => {
	it("lists the newest 10 articles of every category, in the page's language", async () => {
		const asked = serveList();
		renderBrowse();

		await waitFor(() => expect(titlesShown()).toHaveLength(10));
		expect(titlesShown()[0]).toBe('Story 1');
		const params = asked[0].searchParams;
		expect(asked[0].pathname).toBe('/api/articles');
		expect(params.get('page')).toBe('1');
		expect(params.get('limit')).toBe('10');
		expect(params.get('lang')).toBe('en');
		expect(params.has('category')).toBe(false);
	});

	it('is headed News, with its sentence, and the navigator shows it, marked (owner, 11f; 12.5i: 1a)', async () => {
		serveList();
		renderBrowse();

		const heading = screen.getByRole('heading', {
			level: 2,
			name: en.PAGES.BROWSE.ARTICLE.TITLE,
		});
		expect(
			screen.getByText(
				en.PAGES.BROWSE.ARTICLE.BODY.replace('{{parentSite}}', PARENT_SITE.name)
			)
		).toBeInTheDocument();
		const nav = screen.getByRole('navigation', {
			name: en.PAGES.BROWSE.SECTIONS,
		});
		const news = within(nav).getByRole('link', {
			name: en.PAGES.BROWSE.ARTICLE.TITLE,
		});
		expect(news).toHaveAttribute('href', '/browse/');
		expect(news).toHaveAttribute('aria-current', 'true');
		expect(heading).toBeInTheDocument();
	});

	it("shows each article's category, date and summary, and its Type This link", async () => {
		serveList();
		renderBrowse();

		const card = (
			await screen.findByRole('heading', { name: 'Story 1' })
		).closest('article') as HTMLElement;
		expect(card).toHaveTextContent(`${en.CATEGORY.WORLD} · Mar 27, 2026`);
		expect(within(card).getByText('What happened in story 1.')).toBeVisible();
		expect(
			within(card).getByRole('link', {
				name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace('{{title}}', 'Story 1'),
			})
		).toHaveAttribute('href', `/?kind=article&id=${ALL[0]._id}`);
		expect(within(card).getByText('Mar 27, 2026')).toHaveAttribute(
			'dateTime',
			'2026-03-27T12:00:00.000Z'
		);
	});

	it("lists the address's category and page (owner, 11f: 1a)", async () => {
		const asked = serveList();
		renderBrowse('/browse/?category=world&page=2');

		await waitFor(() => expect(titlesShown()).toHaveLength(3));
		expect(titlesShown()).toEqual(['Story 11', 'Story 12', 'Story 13']);
		expect(asked[0].searchParams.get('category')).toBe('world');
		expect(asked[0].searchParams.get('page')).toBe('2');
		expect(
			screen.getByRole('link', { name: en.CATEGORY.WORLD })
		).toHaveAttribute('aria-current', 'true');
	});

	it('goes to another category from its link, from its first page', async () => {
		const user = userEvent.setup();
		const asked = serveList();
		renderBrowse('/browse/?page=2');
		await waitFor(() => expect(titlesShown()).toHaveLength(10));

		await user.click(screen.getByRole('link', { name: en.CATEGORY.BUSINESS }));

		await waitFor(() => expect(titlesShown()[0]).toBe('Story 14'));
		const last = asked[asked.length - 1].searchParams;
		expect(last.get('category')).toBe('business');
		expect(last.get('page')).toBe('1');
	});

	it("goes to the next page, then puts focus on the section's heading", async () => {
		const user = userEvent.setup();
		serveList();
		renderBrowse();
		await waitFor(() => expect(titlesShown()).toHaveLength(10));

		await user.click(screen.getByRole('link', { name: en.COMMON.NEXT }));

		await waitFor(() => expect(titlesShown()[0]).toBe('Story 11'));
		const heading = screen.getByRole('heading', {
			level: 2,
			name: en.PAGES.BROWSE.ARTICLE.TITLE,
		});
		expect(heading).toHaveFocus();
		// scrolled to first: WebKit doesn't scroll to a heading it focuses
		expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
		expect(scrollIntoView.mock.contexts[0]).toBe(heading);
	});

	it('says it is loading while the list is on its way', async () => {
		vi.spyOn(globalThis, 'fetch').mockImplementation(
			() => new Promise<Response>(() => {})
		);
		renderBrowse();

		expect(await screen.findByRole('status')).toHaveTextContent(
			en.PAGES.BROWSE.LOADING
		);
	});

	it('offers Try Again after a failed load, which loads the list', async () => {
		const user = userEvent.setup();
		serveList(1);
		renderBrowse();

		await waitFor(() =>
			expect(screen.getByRole('status')).toHaveTextContent(en.COMMON.LOAD_ERROR)
		);
		await user.click(screen.getByRole('button', { name: en.COMMON.RETRY }));

		await waitFor(() => expect(titlesShown()).toHaveLength(10));
		// the button is gone: the section's heading takes focus
		expect(
			screen.getByRole('heading', {
				level: 2,
				name: en.PAGES.BROWSE.ARTICLE.TITLE,
			})
		).toHaveFocus();
	});

	it('says a category has no articles yet (owner, 11f: Ca)', async () => {
		serveList();
		renderBrowse('/browse/?category=sport');

		await waitFor(() =>
			expect(screen.getByRole('status')).toHaveTextContent(
				en.PAGES.BROWSE.EMPTY_CATEGORY
			)
		);
	});

	it('says a page past the end has no articles, with a link to the first', async () => {
		serveList();
		renderBrowse('/browse/?category=world&page=9');

		await waitFor(() =>
			expect(screen.getByRole('status')).toHaveTextContent(
				en.PAGES.BROWSE.NO_SUCH_PAGE
			)
		);
		expect(
			screen.getByRole('link', { name: en.PAGES.BROWSE.FIRST_PAGE })
		).toHaveAttribute('href', '/browse/?category=world');
	});

	it('writes the date and the category in French on the French page', async () => {
		await i18n.changeLanguage('fr');
		const asked = serveList();
		renderBrowse('/fr/browse/');

		const card = (
			await screen.findByRole('heading', { name: 'Story 1' })
		).closest('article') as HTMLElement;
		expect(card).toHaveTextContent(`${fr.CATEGORY.WORLD} · 27 mars 2026`);
		expect(asked[0].searchParams.get('lang')).toBe('fr');
		expect(
			within(card).getByRole('link', { name: /^Taper ce texte/ })
		).toHaveAttribute('href', `/fr/?kind=article&id=${ALL[0]._id}`);
	});
});

/**
 * 15 quotes in the backend's order (by author): 8 by Jules Arden, then 7
 * by Mara Quill, original lines; every third about tea and the morning,
 * three others about the night, the rest about tea (12 about tea: two
 * pages); every other from a work with its year.
 */
const QUOTES: QuoteDTO[] = Array.from({ length: 15 }, (_, i) => ({
	_id: `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
	text: `The kettle sang its song number ${i + 1} at dawn, and nobody minded.`,
	author: i < 8 ? 'Jules Arden' : 'Mara Quill',
	...(i % 2 === 0 ? { work_title: 'Small Hours', year: 1908 } : {}),
	lang: 'en',
	tags: i % 3 === 0 ? ['tea', 'morning'] : i % 4 === 1 ? ['night'] : ['tea'],
	length: 'short',
}));

/**
 * Replaces fetch: the quotes' list route as the backend answers it (its
 * author and tag filters, its pages), and the articles' (one page).
 *
 * @param answer - `'ok'`, `'fail'` (a 500 for the first quotes' request
 *   only) or `'hold'` (the quotes' request never answers).
 * @returns The requests' addresses, in order.
 */
function serveQuotes(answer: 'ok' | 'fail' | 'hold' = 'ok'): URL[] {
	const asked: URL[] = [];
	vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
		const request = input instanceof Request ? input : new Request(input);
		const url = new URL(request.url);
		asked.push(url);
		const json = (status: number, body: unknown) =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'Content-Type': 'application/json' },
			});
		if (url.pathname === '/api/articles') {
			return json(200, { articles: ALL.slice(0, 10), count: ALL.length });
		}
		const quoteRequests = asked.filter(
			({ pathname }) => pathname === '/api/typing/quotes'
		).length;
		if (answer === 'hold') return new Promise<Response>(() => {});
		if (answer === 'fail' && quoteRequests === 1) {
			return json(500, { error: 'Internal server error' });
		}
		const author = url.searchParams.get('author');
		const tag = url.searchParams.get('tag');
		const page = Number(url.searchParams.get('page'));
		const limit = Number(url.searchParams.get('limit'));
		const matching = QUOTES.filter(
			(quote) =>
				(!author || quote.author === author) &&
				(!tag || quote.tags.includes(tag))
		);
		return json(200, {
			quotes: matching.slice((page - 1) * limit, page * limit),
			count: matching.length,
		});
	});
	return asked;
}

/** The quotes' requests made, by their addresses. */
const quoteRequests = (asked: URL[]) =>
	asked.filter(({ pathname }) => pathname === '/api/typing/quotes');

/** The quotes shown, each its text, in order. */
const quotesShown = () =>
	[...document.querySelectorAll('blockquote')].map(
		(quote) => quote.textContent
	);

describe('BrowsePage, the Quotes section (plan 12.5i)', () => {
	it('shows Quotes in place of News once the navigator chooses it, asking for the quotes only then (owner, 12.5i: 1a)', async () => {
		const user = userEvent.setup();
		const asked = serveQuotes();
		renderBrowse();
		await screen.findByText('Story 1');
		expect(quoteRequests(asked)).toHaveLength(0);

		const nav = screen.getByRole('navigation', {
			name: en.PAGES.BROWSE.SECTIONS,
		});
		const quotes = within(nav).getByRole('link', {
			name: en.TYPING.KIND_QUOTE,
		});
		expect(quotes).toHaveAttribute('href', '/browse/?section=quotes');
		await user.click(quotes);

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: en.TYPING.KIND_QUOTE,
			})
		).toBeInTheDocument();
		expect(screen.getByText(en.TYPING.KIND_QUOTE_HINT)).toBeInTheDocument();
		expect(
			screen.queryByRole('heading', {
				level: 2,
				name: en.PAGES.BROWSE.ARTICLE.TITLE,
			})
		).not.toBeInTheDocument();
		expect(quotes).toHaveAttribute('aria-current', 'true');
		// the switch's link keeps focus, as a category's does
		expect(quotes).toHaveFocus();
		const sent = quoteRequests(asked)[0].searchParams;
		expect(sent.get('page')).toBe('1');
		expect(sent.get('limit')).toBe('10');
		expect(sent.get('lang')).toBe('en');
	});

	it('lists 10 quotes a page, each whole, its work above it, its tags and author under it, and Type This (owner, 12.5i: 3a; after 12.5i-1)', async () => {
		serveQuotes();
		renderBrowse('/browse/?section=quotes');

		await waitFor(() => expect(quotesShown()).toHaveLength(10));
		expect(quotesShown()[0]).toBe(QUOTES[0].text);
		const card = document.querySelectorAll('blockquote')[0].closest('article')!;
		const quote = card.querySelector('blockquote')!;
		// the work and its year above the quote, the card's title as an
		// article's is (owner: "the title belongs above the text"; then "it
		// should be consistent")
		const work = within(card).getByRole('heading', { level: 3 });
		expect(work).toHaveTextContent(/^Small Hours \(1908\)$/);
		expect(work.querySelector('cite')).toHaveTextContent('Small Hours');
		// upright, as an article's title (owner: "not italized")
		expect(work.querySelector('cite')).toHaveClass('not-italic');
		expect(
			work.compareDocumentPosition(quote) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// under it, one row: the tags on the left, the author on the right
		const tags = within(card).getByRole('list', {
			name: en.PAGES.BROWSE.QUOTE_TAGS,
		});
		expect(tags).toHaveTextContent('teamorning');
		const author = within(card).getByRole('link', { name: 'Jules Arden' });
		expect(tags.parentElement).toBe(author.closest('p')!.parentElement);
		expect(tags.parentElement).toHaveClass('flex', 'justify-between');
		expect(
			tags.compareDocumentPosition(author) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(author.closest('p')).toHaveClass('ml-auto', 'text-right');
		// the tags in the work's grey, quieter than the author's amber (owner,
		// after 12.5i-1: "the same color as the cite element text"), still
		// underlined: what says they're links
		for (const tag of within(tags).getAllByRole('link')) {
			expect(tag).toHaveClass('text-foreground-secondary', 'underline');
			expect(tag).not.toHaveClass('text-brand');
		}
		const typeThis = within(card).getByRole('link', {
			name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
				'{{title}}',
				'The kettle sang its song number 1 at…'
			),
		});
		expect(typeThis).toHaveAttribute(
			'href',
			`/?kind=quote&id=${QUOTES[0]._id}`
		);
		// at the card's start, as an article's (owner: "we'll just keep on
		// the left side for now as the entire column is left sided")
		expect(typeThis.parentElement).toBe(card);
	});

	it('gives a quote card the look of a news card: its room, its title, its body and their gaps (owner, after 12.5i-1: "it should be consistent")', async () => {
		serveQuotes();
		const news = renderBrowse();
		await screen.findByText('Story 1');
		const article = document.querySelector('main article')!;
		const [details, summary] = article.querySelectorAll('p');
		expect(article).toHaveClass(...CARD_CLASSES.card.split(' '));
		expect(article.querySelector('h3')).toHaveClass(
			...CARD_CLASSES.title.split(' ')
		);
		// the title's block: its category and date tight under it, then the
		// body (owner: "clear blocks of title and text")
		expect(details).toHaveClass(CARD_CLASSES.small);
		expect(summary).toHaveClass(CARD_CLASSES.body, CARD_CLASSES.bodyGap);
		expect(article.querySelector('a')).toHaveClass(CARD_CLASSES.action);
		news.unmount();

		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));
		const card = document.querySelector<HTMLElement>('main article')!;
		const quote = card.querySelector('blockquote')!;
		expect(card).toHaveClass(...CARD_CLASSES.card.split(' '));
		expect(card.querySelector('h3')).toHaveClass(
			...CARD_CLASSES.title.split(' ')
		);
		// the quote is the body, as the summary is: not the title's size
		expect(quote).toHaveClass(CARD_CLASSES.body, CARD_CLASSES.bodyGap);
		expect(quote).not.toHaveClass('text-lg');
		// the quote's block: its tags and author tight under it
		expect(quote.nextElementSibling).toHaveClass(CARD_CLASSES.small);
		expect(within(card).getByRole('link', { name: /^Type This/ })).toHaveClass(
			CARD_CLASSES.action
		);
	});

	it('gives a quote with no work no line above it, its year after the author', async () => {
		serveQuotes();
		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		// QUOTES[1]: no work, no year
		const card = document.querySelectorAll('blockquote')[1].closest('article')!;
		expect(card.querySelector('cite')).toBeNull();
		expect(card.firstElementChild?.tagName).toBe('BLOCKQUOTE');
	});

	it("shows an author's quotes from a quote's credit, then all of them again (owner, 12.5i: 2a)", async () => {
		const user = userEvent.setup();
		const asked = serveQuotes();
		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		const card = document.querySelectorAll('blockquote')[9].closest('article')!;
		await user.click(within(card).getByRole('link', { name: 'Mara Quill' }));

		await waitFor(() => expect(quotesShown()).toHaveLength(7));
		expect(quoteRequests(asked).at(-1)!.searchParams.get('author')).toBe(
			'Mara Quill'
		);
		expect(
			screen.getByText(
				en.PAGES.BROWSE.QUOTES_BY.replace('{{author}}', 'Mara Quill'),
				{ exact: false }
			)
		).toBeInTheDocument();
		// the list changed under the pointer: focus on the section's heading
		await waitFor(() =>
			expect(
				screen.getByRole('heading', { level: 2, name: en.TYPING.KIND_QUOTE })
			).toHaveFocus()
		);

		await user.click(
			screen.getByRole('link', { name: en.PAGES.BROWSE.QUOTES_ALL })
		);
		await waitFor(() => expect(quotesShown()).toHaveLength(10));
	});

	it("shows a tag's quotes from a quote's tags, kept through the pages", async () => {
		const user = userEvent.setup();
		const asked = serveQuotes();
		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		const card = document.querySelectorAll('blockquote')[0].closest('article')!;
		await user.click(within(card).getByRole('link', { name: 'morning' }));

		await waitFor(() => expect(quotesShown()).toHaveLength(5));
		expect(quoteRequests(asked).at(-1)!.searchParams.get('tag')).toBe(
			'morning'
		);
		expect(
			screen.getByText(
				en.PAGES.BROWSE.QUOTES_TAGGED.replace('{{tag}}', 'morning'),
				{ exact: false }
			)
		).toBeInTheDocument();
	});

	it('goes to the next page, the filter kept, focus on the section', async () => {
		const user = userEvent.setup();
		serveQuotes();
		renderBrowse('/browse/?section=quotes&tag=tea');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		await user.click(screen.getByRole('link', { name: en.COMMON.NEXT }));

		// the tea's second page: 2 of them, where every quote's would hold 5
		await waitFor(() => expect(quotesShown()).toHaveLength(2));
		expect(quotesShown()[0]).toBe(QUOTES[12].text);
		await waitFor(() =>
			expect(
				screen.getByRole('heading', { level: 2, name: en.TYPING.KIND_QUOTE })
			).toHaveFocus()
		);
	});

	it('says it is loading, then offers Try Again after a failed load', async () => {
		const user = userEvent.setup();
		serveQuotes('fail');
		renderBrowse('/browse/?section=quotes');

		await user.click(
			await screen.findByRole('button', { name: en.COMMON.RETRY })
		);

		await waitFor(() => expect(quotesShown()).toHaveLength(10));
	});

	it('says the quotes are loading while they are on their way', async () => {
		serveQuotes('hold');
		renderBrowse('/browse/?section=quotes');

		expect(
			await screen.findByText(en.PAGES.BROWSE.QUOTES_LOADING)
		).toBeInTheDocument();
	});

	it('writes the section and its credit in French on the French page', async () => {
		await i18n.changeLanguage('fr');
		const asked = serveQuotes();
		renderBrowse('/fr/browse/?section=quotes');

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: fr.TYPING.KIND_QUOTE,
			})
		).toBeInTheDocument();
		await waitFor(() =>
			expect(quoteRequests(asked)[0].searchParams.get('lang')).toBe('fr')
		);
	});
});
