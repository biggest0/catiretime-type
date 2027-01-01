import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import BrowsePage from '@/pages/BrowsePage';
import { CARD_CLASSES } from '@/components/typing/content/cardClasses';
import { DRILL_LESSONS } from '@/constants/drillLessons';
import type { ArticleInfoDTO } from '@/types/articleDto';
import type { DrillDTO } from '@/types/drillDto';
import type { PassageInfoDTO, WorkDTO } from '@/types/passageDto';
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

describe('BrowsePage, its top (after plan 12.5i-2c)', () => {
	it('draws a line, as the header does, between its title, description and navigator and the section shown (owner: "a border like the one separating the header")', async () => {
		serveQuotes();
		renderBrowse('/browse/?section=quotes');

		const nav = screen.getByRole('navigation', {
			name: en.PAGES.BROWSE.SECTIONS,
		});
		const top = nav.parentElement!;
		expect(top).toHaveClass('border-b-2', 'border-border-subtle');
		// the sections' column wide, not the page's (owner: "just the width of
		// the column of the sections"), the navigator close above the line
		// ("a closer tie")
		expect(top).toHaveClass('max-w-3xl', 'pb-3');
		// the title and its description above the line, with the navigator
		expect(top).toContainElement(screen.getByRole('heading', { level: 1 }));
		expect(top).toContainElement(screen.getByText(en.SEO.BROWSE.DESCRIPTION));
		// the section shown under it
		const quotes = await screen.findByRole('heading', {
			level: 2,
			name: en.TYPING.KIND_QUOTE,
		});
		expect(top).not.toContainElement(quotes);
		expect(
			top.compareDocumentPosition(quotes) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});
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
 * pages); every other from a work with its year; the third's translated,
 * and the fourth, from no work, has a year and a translator.
 */
const QUOTES: QuoteDTO[] = Array.from({ length: 15 }, (_, i) => ({
	_id: `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
	text: `The kettle sang its song number ${i + 1} at dawn, and nobody minded.`,
	author: i < 8 ? 'Jules Arden' : 'Mara Quill',
	...(i % 2 === 0 ? { work_title: 'Small Hours', year: 1908 } : {}),
	...(i === 2 ? { translator: 'Ida Fenwick' } : {}),
	...(i === 3 ? { year: 1911, translator: 'Ida Fenwick' } : {}),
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
		// the author alone, amber, its line only on hover (owner, after
		// 12.5i-2: "the author does not need an underline"; A)
		expect(author.closest('p')).toHaveTextContent(/^Jules Arden$/);
		expect(author).toHaveClass('text-brand', 'no-underline', 'hover:underline');
		expect(author).not.toHaveClass('underline');
		// the tags in the work's grey, quieter than the author's amber (owner,
		// after 12.5i-1: "the same color as the cite element text"), each in a
		// subtle box, no line, no sign (owner, after 12.5i-2: "a subtle block
		// for each tag word"), named by its tag
		for (const tag of within(tags).getAllByRole('link')) {
			expect(tag).toHaveClass(
				'bg-muted',
				'rounded-md',
				'text-foreground-secondary'
			);
			expect(tag).not.toHaveClass('underline');
			expect(tag).not.toHaveClass('text-brand');
			expect(tag.children).toHaveLength(0);
		}
		expect(within(tags).getByRole('link', { name: 'tea' })).toHaveTextContent(
			/^tea$/
		);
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
		// its tags and author under it, with more room than a small line's
		// (owner, after 12.5i-2: "space the tag line a bit more")
		expect(quote.nextElementSibling).toHaveClass('mt-3');
		expect(quote.nextElementSibling).not.toHaveClass(CARD_CLASSES.small);
		expect(within(card).getByRole('link', { name: /^Type This/ })).toHaveClass(
			CARD_CLASSES.action
		);
	});

	it("puts a translated quote's translator in its title, before the year, which is the translation's (owner, after 12.5i-2: A)", async () => {
		serveQuotes();
		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		// QUOTES[2]: Small Hours, 1908, translated
		const card = document.querySelectorAll('blockquote')[2].closest('article')!;
		const title = within(card).getByRole('heading', { level: 3 });
		expect(title).toHaveTextContent(
			`Small Hours, ${en.TYPING.CREDIT_TRANSLATOR.replace('{{translator}}', 'Ida Fenwick')} (1908)`
		);
		expect(title.querySelector('cite')).toHaveTextContent(/^Small Hours$/);
		expect(
			within(card).getByRole('link', { name: 'Jules Arden' }).closest('p')
		).toHaveTextContent(/^Jules Arden$/);
	});

	it('gives a quote with no work no line above it, and the author alone: no year or translator', async () => {
		serveQuotes();
		renderBrowse('/browse/?section=quotes');
		await waitFor(() => expect(quotesShown()).toHaveLength(10));

		// QUOTES[1]: no work, no year
		const card = document.querySelectorAll('blockquote')[1].closest('article')!;
		expect(card.querySelector('cite')).toBeNull();
		expect(card.firstElementChild?.tagName).toBe('BLOCKQUOTE');
		// QUOTES[3]: no work, a year and a translator, shown on the typing
		// page only (its credit), so the author stands alone
		const dated = document
			.querySelectorAll('blockquote')[3]
			.closest('article')!;
		expect(dated.querySelector('h3')).toBeNull();
		expect(
			within(dated).getByRole('link', { name: 'Jules Arden' }).closest('p')
		).toHaveTextContent(/^Jules Arden$/);
		expect(dated).not.toHaveTextContent('1911');
		expect(dated).not.toHaveTextContent('Ida Fenwick');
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

/** The works' ids, as the backend gives them (lowercase UUIDs). */
const NOTES = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b';
const LETTERS = 'a4b5c6d7-e8f9-4a0b-9c1d-3e4f5a6b7c8d';
const SMALL_HOURS = 'd0e1f2a3-b4c5-4d6e-9f7a-8b9c0d1e2f3a';
const EMPTY_WORK = 'e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b';

/**
 * The works, in the backend's order (by author, then title): two English
 * prose works, one translated, an English book of poems, a French prose
 * work, and one with no passages yet; original titles by made-up authors.
 * The backend adds each one's first passage (`serveLibrary`).
 */
const WORKS: WorkDTO[] = [
	{
		_id: LETTERS,
		title: 'Letters to the Fourth Floor',
		author: 'Ida Fenwick',
		year: 1923,
		translator: 'Theodora Ashworth-Lindqvist',
		form: 'prose',
		lang: 'en',
		passage_count: 1,
	},
	{
		_id: SMALL_HOURS,
		title: 'Small Hours',
		author: 'Jules Arden',
		year: 1908,
		form: 'poem',
		lang: 'en',
		passage_count: 2,
	},
	{
		_id: NOTES,
		title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		year: 1911,
		form: 'prose',
		lang: 'en',
		passage_count: 3,
	},
	{
		_id: EMPTY_WORK,
		title: 'Notes Not Yet Written',
		author: 'Mara Quill',
		form: 'prose',
		lang: 'en',
		passage_count: 0,
	},
	{
		_id: 'b5c6d7e8-f9a0-4b1c-8d2e-4f5a6b7c8d9e',
		title: 'Notes du troisième étage',
		author: 'Mara Quill',
		year: 1911,
		form: 'prose',
		lang: 'fr',
		passage_count: 2,
	},
];

/**
 * A passage of a work, as a list gives it.
 *
 * @param work - Its work.
 * @param position - Its place in the work.
 * @param fields - Its title, length and excerpt.
 * @returns The passage.
 */
const passageOf = (
	work: WorkDTO,
	position: number,
	fields: Pick<PassageInfoDTO, 'length' | 'excerpt'> & { title?: string }
): PassageInfoDTO => ({
	_id: `${work._id.slice(0, 24)}${String(position).padStart(12, '0')}`,
	work_id: work._id,
	work_title: work.title,
	author: work.author,
	form: work.form,
	lang: work.lang,
	position,
	...fields,
});

/** The passages, by work, then in order. */
const PASSAGES: PassageInfoDTO[] = [
	passageOf(WORKS[0], 1, {
		title: 'A Letter',
		length: 'short',
		excerpt: 'Dear neighbour, the stairs creak again at night.',
	}),
	passageOf(WORKS[1], 1, {
		title: 'The Kettle',
		length: 'short',
		// cut, as the backend ends one ("…": handoff §22)
		excerpt: 'The kettle sings at six, the window…',
	}),
	passageOf(WORKS[1], 2, {
		title: 'The Window',
		length: 'short',
		excerpt: 'Rain on the glass counts the hours slowly.',
	}),
	passageOf(WORKS[2], 1, {
		title: 'The First Morning',
		length: 'short',
		excerpt: 'The cat woke first, as it always did, and sat by the…',
	}),
	passageOf(WORKS[2], 2, {
		length: 'medium',
		excerpt: 'By noon the third floor had settled into its usual quiet.',
	}),
	passageOf(WORKS[2], 3, {
		title: 'The Stairs',
		length: 'long',
		excerpt: 'Nobody counted the stairs any more, except the cat.',
	}),
	passageOf(WORKS[4], 1, {
		title: 'Le premier matin',
		length: 'short',
		excerpt: 'Le chat s’éveilla le premier, comme toujours, et…',
	}),
	passageOf(WORKS[4], 2, {
		length: 'medium',
		excerpt: 'À midi, le troisième étage avait retrouvé son calme.',
	}),
];

/**
 * Replaces fetch: the works' and the passages' list routes as the backend
 * answers them (the form, the work, the language, the pages; each work with
 * its first passage, handoff §23), and the articles' (one page).
 *
 * @param answer - `'ok'`, `'fail'` (a 500 for the first works' request
 *   only) or `'hold'` (the works' requests never answer).
 * @param options.firstPassages - `false`: the works without their first
 *   passage, as the backend sent them before handoff §23.
 * @returns The requests' addresses, in order.
 */
function serveLibrary(
	answer: 'ok' | 'fail' | 'hold' = 'ok',
	{ firstPassages = true }: { firstPassages?: boolean } = {}
): URL[] {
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
		const params = url.searchParams;
		const page = Number(params.get('page'));
		const limit = Number(params.get('limit'));
		const lang = params.get('lang');
		if (url.pathname === '/api/articles') {
			return json(200, { articles: ALL.slice(0, 10), count: ALL.length });
		}
		if (url.pathname === '/api/typing/works') {
			const works = asked.filter(
				({ pathname }) => pathname === '/api/typing/works'
			).length;
			if (answer === 'hold') return new Promise<Response>(() => {});
			if (answer === 'fail' && works === 1) {
				return json(500, { error: 'Internal server error' });
			}
			const matching = WORKS.filter(
				(work) => work.lang === lang && work.form === params.get('form')
			);
			return json(200, {
				works: matching.slice((page - 1) * limit, page * limit).map((work) =>
					firstPassages
						? {
								...work,
								first_passage: PASSAGES.find(
									(passage) =>
										passage.work_id === work._id && passage.position === 1
								),
							}
						: work
				),
				count: matching.length,
			});
		}
		const matching = PASSAGES.filter(
			(passage) =>
				passage.lang === lang && passage.work_id === params.get('workId')
		);
		return json(200, {
			passages: matching.slice((page - 1) * limit, page * limit),
			count: matching.length,
		});
	});
	return asked;
}

/** The requests made to a route, by its path. */
const requestsTo = (asked: URL[], path: string) =>
	asked.filter(({ pathname }) => pathname === path);

/** The cards' titles shown, in order. */
const cardTitles = () =>
	screen
		.queryAllByRole('heading', { level: 3 })
		.map((heading) => heading.textContent);

/**
 * A count of passages as a work's card writes it.
 *
 * @param form - The text, with `{{count, number}}` in it.
 * @param count - The number.
 * @returns The text shown.
 */
const counted = (form: string, count: number) =>
	form.replace('{{count, number}}', String(count));

/**
 * A work card's title line and small line: its count right after its
 * title (owner, after 12.5i-2b: "put it right after the title"), its credit
 * on the line under them.
 *
 * @param card - The card.
 * @returns The title's row, the count's text (`null` for none), and the
 *   credit's.
 */
function cardLines(card: Element) {
	const title = card.querySelector('h3')!;
	return {
		row: title.parentElement!,
		countText: title.nextElementSibling?.textContent ?? null,
		credit: title.parentElement!.nextElementSibling!.textContent,
	};
}

describe('BrowsePage, the Prose and Poems sections (plan 12.5i-2)', () => {
	it('switches to Prose: its works, each its title a link to its passages, its credit and first passage, Read More where it was cut, and Type This (owner, 12.5i-2: 1a; 12.5i-2b: 2a; 12.5i-2c)', async () => {
		const user = userEvent.setup();
		const asked = serveLibrary();
		renderBrowse();
		await screen.findByText('Story 1');

		const nav = screen.getByRole('navigation', {
			name: en.PAGES.BROWSE.SECTIONS,
		});
		const prose = within(nav).getByRole('link', { name: en.TYPING.KIND_PROSE });
		expect(prose).toHaveAttribute('href', '/browse/?section=prose');
		await user.click(prose);

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: en.TYPING.KIND_PROSE,
			})
		).toBeInTheDocument();
		expect(screen.getByText(en.TYPING.KIND_PROSE_HINT)).toBeInTheDocument();
		await waitFor(() =>
			expect(cardTitles()).toEqual([
				'Letters to the Fourth Floor',
				'Notes from the Third Floor',
				'Notes Not Yet Written',
			])
		);
		const sent = requestsTo(asked, '/api/typing/works')[0].searchParams;
		expect(sent.get('form')).toBe('prose');
		expect(sent.get('limit')).toBe('10');
		expect(sent.get('lang')).toBe('en');

		const [letters, notes, empty] = screen.getAllByRole('article');
		// a work of one passage: its count after its title, its text whole
		// (nothing to open), and Type This
		expect(cardLines(letters)).toMatchObject({
			credit: 'Ida Fenwick, translated by Theodora Ashworth-Lindqvist · 1923',
			countText: counted(en.PAGES.BROWSE.PASSAGE_COUNT_one, 1),
		});
		expect(letters).toHaveTextContent(PASSAGES[0].excerpt);
		expect(within(letters).queryByRole('button')).toBeNull();
		expect(
			within(letters).getByRole('link', {
				name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
					'{{title}}',
					'Letters to the Fourth Floor'
				),
			})
		).toHaveAttribute('href', `/?kind=prose&id=${PASSAGES[0]._id}`);
		// a work of several: its count, what says there's more (owner, after
		// 12.5i-2b: "there should be an indicator that theres X number of
		// passages"), right after its title ("put it right after the title"),
		// its credit under them, its first passage's text with Read More (it
		// was cut), and Type This for it; its title the link to its passages,
		// See More's place until 12.5i-2c (owner: "this functionality will go
		// to the title")
		const line = cardLines(notes);
		expect(line).toMatchObject({
			credit: 'Mara Quill · 1911',
			countText: counted(en.PAGES.BROWSE.PASSAGE_COUNT_other, 3),
		});
		expect(line.row).toHaveClass('flex', 'flex-wrap', 'items-baseline');
		expect(notes).toHaveTextContent(PASSAGES[3].excerpt);
		expect(
			within(notes).getByRole('button', {
				name: en.PAGES.BROWSE.READ_MORE_NAMED.replace(
					'{{title}}',
					'Notes from the Third Floor'
				),
			})
		).toHaveAttribute('aria-expanded', 'false');
		const [title, typeThis] = within(notes).getAllByRole('link');
		expect(title).toHaveAccessibleName('Notes from the Third Floor');
		expect(title.closest('h3')).not.toBeNull();
		expect(title).toHaveAttribute(
			'href',
			`/browse/?section=prose&work=${NOTES}#prose`
		);
		expect(typeThis).toHaveAccessibleName(
			en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
				'{{title}}',
				'Notes from the Third Floor'
			)
		);
		expect(typeThis).toHaveAttribute(
			'href',
			`/?kind=prose&id=${PASSAGES[3]._id}`
		);
		expect(within(notes).getAllByRole('link')).toHaveLength(2);
		// a work with no passage yet: its count, and See the Passages
		expect(empty).toHaveTextContent(
			counted(en.PAGES.BROWSE.PASSAGE_COUNT_other, 0)
		);
		expect(
			within(empty).getByRole('link', { name: /^See the Passages/ })
		).toHaveAttribute(
			'href',
			`/browse/?section=prose&work=${EMPTY_WORK}#prose`
		);
	});

	it("keeps a work's count and See the Passages when the backend sends no first passage (before handoff §23 is live)", async () => {
		serveLibrary('ok', { firstPassages: false });
		renderBrowse('/browse/?section=prose');
		await waitFor(() => expect(cardTitles()).toHaveLength(3));

		const notes = screen.getAllByRole('article')[1];
		expect(notes).toHaveTextContent(
			counted(en.PAGES.BROWSE.PASSAGE_COUNT_other, 3)
		);
		// the count is the body: not after the title too
		expect(cardLines(notes)).toMatchObject({
			countText: null,
			credit: 'Mara Quill · 1911',
		});
		expect(within(notes).getAllByRole('link')).toHaveLength(1);
		expect(
			within(notes).getByRole('link', {
				name: en.PAGES.BROWSE.SEE_PASSAGES_NAMED.replace(
					'{{title}}',
					'Notes from the Third Floor'
				),
			})
		).toHaveAttribute('href', `/browse/?section=prose&work=${NOTES}#prose`);
	});

	it("shows a work's passages in order from its title, the work's title the heading and its author under it, then the works again from Back (owner, 12.5i-2: 1a; 12.5i-2c; after it)", async () => {
		const user = userEvent.setup();
		const asked = serveLibrary();
		renderBrowse('/browse/?section=prose');
		const notes = (await screen.findAllByRole('article'))[1];

		await user.click(
			within(notes).getByRole('link', { name: 'Notes from the Third Floor' })
		);

		await waitFor(() =>
			expect(cardTitles()).toEqual([
				'The First Morning',
				en.PAGES.BROWSE.PASSAGE_NUMBER.replace('{{number}}', '2'),
				'The Stairs',
			])
		);
		const sent = requestsTo(asked, '/api/typing/passages').at(-1)!.searchParams;
		expect(sent.get('workId')).toBe(NOTES);
		expect(sent.get('limit')).toBe('50');
		// the work's title is the section's heading, its author under it, in
		// the description's place (owner, after 12.5i-2c: "lets make the header
		// the title"; the section is in the navigator, and Back says it)
		const heading = screen.getByRole('heading', {
			level: 2,
			name: 'Notes from the Third Floor',
		});
		expect(heading.nextElementSibling!.textContent).toBe('Mara Quill');
		expect(
			screen.queryByRole('heading', { level: 2, name: en.TYPING.KIND_PROSE })
		).toBeNull();
		expect(screen.queryByText(en.TYPING.KIND_PROSE_HINT)).toBeNull();
		// the section names itself by it
		expect(heading.closest('section')).toHaveAccessibleName(
			'Notes from the Third Floor'
		);
		// the list changed under the pointer: focus on the section's heading
		await waitFor(() => expect(heading).toHaveFocus());

		// the way back, an arrow before it ("a back arrow or some sort of
		// indicator"; "All works" until then)
		const back = screen.getByRole('link', {
			name: en.PAGES.BROWSE.BACK_TO_PROSE,
		});
		expect(back).toHaveAttribute('href', '/browse/?section=prose#prose');
		expect(back.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
		await user.click(back);
		await waitFor(() => expect(cardTitles()).toHaveLength(3));
		expect(cardTitles()[0]).toBe('Letters to the Fourth Floor');
		expect(
			screen.getByRole('heading', { level: 2, name: en.TYPING.KIND_PROSE })
		).toBeInTheDocument();
		expect(screen.getByText(en.TYPING.KIND_PROSE_HINT)).toBeInTheDocument();
		expect(
			screen.queryByRole('link', { name: en.PAGES.BROWSE.BACK_TO_PROSE })
		).toBeNull();
	});

	it('gives each passage its length in the small line, its excerpt as its body, Read More where it was cut, and Type This to the typing page (owner, 12.5i-2: 3a; 12.5i-2c: 4a)', async () => {
		serveLibrary();
		renderBrowse(`/browse/?section=prose&work=${NOTES}`);

		await waitFor(() => expect(cardTitles()).toHaveLength(3));
		const [first, second] = screen.getAllByRole('article');
		// a passage's title is no link: there's nothing further
		expect(within(first).getAllByRole('link')).toHaveLength(1);
		expect(
			within(first).getByRole('button', {
				name: en.PAGES.BROWSE.READ_MORE_NAMED.replace(
					'{{title}}',
					'The First Morning'
				),
			})
		).toBeInTheDocument();
		expect(within(second).queryByRole('button')).toBeNull();
		const name = en.PAGES.BROWSE.PASSAGE_NUMBER.replace('{{number}}', '2');
		expect(second).toHaveTextContent(en.TYPING.LENGTH_MEDIUM);
		expect(second).toHaveTextContent(PASSAGES[4].excerpt);
		expect(
			within(second).getByRole('link', {
				name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace('{{title}}', name),
			})
		).toHaveAttribute('href', `/?kind=prose&id=${PASSAGES[4]._id}`);
	});

	it('lists the books of poems under Poems, each with its first poem, typed as a poem', async () => {
		const user = userEvent.setup();
		const asked = serveLibrary();
		renderBrowse('/browse/?section=poems');

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: en.TYPING.KIND_POEM,
			})
		).toBeInTheDocument();
		await waitFor(() => expect(cardTitles()).toEqual(['Small Hours']));
		expect(
			requestsTo(asked, '/api/typing/works')[0].searchParams.get('form')
		).toBe('poem');
		expect(screen.getByRole('article')).toHaveTextContent(PASSAGES[1].excerpt);
		expect(cardLines(screen.getByRole('article'))).toMatchObject({
			credit: 'Jules Arden · 1908',
			countText: counted(en.PAGES.BROWSE.POEM_COUNT_other, 2),
		});
		expect(
			screen.getByRole('link', { name: /^Type This: Small Hours/ })
		).toHaveAttribute('href', `/?kind=poem&id=${PASSAGES[1]._id}`);

		expect(
			screen.getByRole('button', { name: /^Read More: Small Hours/ })
		).toBeInTheDocument();

		await user.click(screen.getByRole('link', { name: 'Small Hours' }));

		await waitFor(() =>
			expect(cardTitles()).toEqual(['The Kettle', 'The Window'])
		);
		expect(
			screen.getByRole('link', { name: en.PAGES.BROWSE.BACK_TO_POEMS })
		).toHaveAttribute('href', '/browse/?section=poems#poems');
		expect(
			screen.getByRole('heading', { level: 2, name: 'Small Hours' })
		).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: /^Type This: The Kettle/ })
		).toHaveAttribute('href', `/?kind=poem&id=${PASSAGES[1]._id}`);
	});

	it("says a work has no passages yet, with the way back, the section's heading and description kept (no passage names the work)", async () => {
		serveLibrary();
		renderBrowse(`/browse/?section=prose&work=${EMPTY_WORK}`);

		expect(
			await screen.findByText(en.PAGES.BROWSE.PASSAGES_EMPTY)
		).toBeInTheDocument();
		// no passage names the work: the section's heading and description
		expect(
			screen.getByRole('heading', { level: 2, name: en.TYPING.KIND_PROSE })
		).toBeInTheDocument();
		expect(screen.getByText(en.TYPING.KIND_PROSE_HINT)).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: en.PAGES.BROWSE.BACK_TO_PROSE })
		).toHaveAttribute('href', '/browse/?section=prose#prose');
	});

	it('says the works are loading, then offers Try Again after a failed load', async () => {
		const user = userEvent.setup();
		serveLibrary('hold');
		const held = renderBrowse('/browse/?section=prose');
		expect(
			await screen.findByText(en.PAGES.BROWSE.WORKS_LOADING)
		).toBeInTheDocument();
		held.unmount();
		vi.restoreAllMocks();

		serveLibrary('fail');
		renderBrowse('/browse/?section=prose');
		await user.click(
			await screen.findByRole('button', { name: en.COMMON.RETRY })
		);
		await waitFor(() => expect(cardTitles()).toHaveLength(3));
	});

	it('writes the section and its buttons in French on the French page', async () => {
		await i18n.changeLanguage('fr');
		const asked = serveLibrary();
		renderBrowse('/fr/browse/?section=prose');

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: fr.TYPING.KIND_PROSE,
			})
		).toBeInTheDocument();
		await waitFor(() =>
			expect(cardTitles()).toEqual(['Notes du troisième étage'])
		);
		expect(
			requestsTo(asked, '/api/typing/works')[0].searchParams.get('lang')
		).toBe('fr');
		const card = screen.getByRole('article');
		expect(cardLines(card)).toMatchObject({
			credit: 'Mara Quill · 1911',
			countText: counted(fr.PAGES.BROWSE.PASSAGE_COUNT_other, 2),
		});
		expect(card).toHaveTextContent(PASSAGES[6].excerpt);
		const typeThis = within(card).getByText(fr.PAGES.BROWSE.TYPE_THIS);
		expect(typeThis.closest('a')).toHaveAttribute(
			'href',
			`/fr/?kind=prose&id=${PASSAGES[6]._id}`
		);
		expect(typeThis.closest('a')).toHaveAttribute(
			'aria-label',
			fr.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
				'{{title}}',
				'Notes du troisième étage'
			)
		);
		expect(
			within(card).getByText(fr.PAGES.BROWSE.READ_MORE).closest('button')
		).toHaveAttribute(
			'aria-label',
			fr.PAGES.BROWSE.READ_MORE_NAMED.replace(
				'{{title}}',
				'Notes du troisième étage'
			)
		);
	});

	it("keeps a work's passages in its own language through a language switch, the new language's works from Back (as a passage keeps its own, 12.5b: 1a)", async () => {
		const user = userEvent.setup();
		const asked = serveLibrary();
		renderBrowse(`/browse/?section=prose&work=${NOTES}`);
		await waitFor(() => expect(cardTitles()).toHaveLength(3));

		await act(() => i18n.changeLanguage('fr'));

		// the work's own title, in its own language; the page's words French
		expect(
			screen.getByRole('heading', {
				level: 2,
				name: 'Notes from the Third Floor',
			})
		).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: fr.PAGES.BROWSE.BACK_TO_PROSE })
		).toBeInTheDocument();
		expect(cardTitles()[0]).toBe('The First Morning');
		// every request for its passages in its own language (the French
		// corpus has none of an English work's)
		for (const url of requestsTo(asked, '/api/typing/passages')) {
			expect(url.searchParams.get('lang')).toBe('en');
		}

		await user.click(
			screen.getByRole('link', { name: fr.PAGES.BROWSE.BACK_TO_PROSE })
		);
		await waitFor(() =>
			expect(cardTitles()).toEqual(['Notes du troisième étage'])
		);
	});
});

/** The backend's lessons, made up, one of two paragraphs, one of one. */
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
 * Replaces fetch: the backend's drill lessons, as it answers them, and the
 * articles' list (one page).
 *
 * @param answer - `'ok'`, `'fail'` (a 500 for the lessons' first request)
 *   or `'hold'` (the lessons' request never answers).
 * @returns The requests' addresses, in order.
 */
function serveDrills(answer: 'ok' | 'fail' | 'hold' = 'ok'): URL[] {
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
		const lessons = asked.filter(
			({ pathname }) => pathname === '/api/typing/drills'
		).length;
		if (answer === 'hold') return new Promise<Response>(() => {});
		if (answer === 'fail' && lessons === 1) {
			return json(500, { error: 'Internal server error' });
		}
		return json(200, { drills: BACKEND_DRILLS });
	});
	return asked;
}

/**
 * A lesson's name, as its card's title writes it.
 *
 * @param number - Its place in the list, from 1.
 * @param title - Its title.
 * @returns E.g. "7. E and I".
 */
const lessonName = (number: number, title: string) =>
	en.TYPING.LESSON_NAME.replace('{{number}}', String(number)).replace(
		'{{title}}',
		title
	);

describe('BrowsePage, the Drills section (plan 12.5i-3; owner: 1b, 2a, 3a)', () => {
	it('switches to Drills: the lessons in order, 10 a page, each its number and title, its first paragraph, and Type This as written', async () => {
		const user = userEvent.setup();
		serveDrills();
		renderBrowse();
		await screen.findByText('Story 1');

		const drills = within(
			screen.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
		).getByRole('link', { name: en.TYPING.KIND_DRILL });
		expect(drills).toHaveAttribute('href', '/browse/?section=drills');
		await user.click(drills);

		expect(
			await screen.findByRole('heading', {
				level: 2,
				name: en.TYPING.KIND_DRILL,
			})
		).toBeInTheDocument();
		expect(screen.getByText(en.TYPING.KIND_DRILL_HINT)).toBeInTheDocument();
		// 1b: 10 a page, as every list
		await waitFor(() =>
			expect(cardTitles()).toEqual(
				DRILL_LESSONS.slice(0, 10).map(({ title }, index) =>
					lessonName(index + 1, title.en)
				)
			)
		);
		const first = screen.getAllByRole('article')[0];
		// 2a: no small line, its first paragraph, the rest a click away
		expect(
			first.querySelector('h3')!.parentElement!.nextElementSibling
		).toHaveTextContent(DRILL_LESSONS[0].paragraphs[0]);
		expect(first).not.toHaveTextContent(DRILL_LESSONS[0].paragraphs[1]);
		await user.click(
			within(first).getByRole('button', {
				name: en.PAGES.BROWSE.READ_MORE_NAMED.replace(
					'{{title}}',
					lessonName(1, DRILL_LESSONS[0].title.en)
				),
			})
		);
		for (const paragraph of DRILL_LESSONS[0].paragraphs) {
			expect(first).toHaveTextContent(paragraph);
		}
		// 3a: the lesson as written
		expect(
			within(first).getByRole('link', {
				name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
					'{{title}}',
					lessonName(1, DRILL_LESSONS[0].title.en)
				),
			})
		).toHaveAttribute('href', '/?kind=drill&id=1');
		expect(
			screen.getByRole('navigation', { name: en.COMMON.PAGES })
		).toBeInTheDocument();
	});

	it("numbers the backend's lessons on from the twenty, on the list's last page", async () => {
		serveDrills();
		renderBrowse('/browse/?section=drills&page=3');

		await waitFor(() =>
			expect(cardTitles()).toEqual([
				lessonName(21, 'Round brackets'),
				lessonName(22, 'Plus and equals'),
			])
		);
		const [brackets, plus] = screen.getAllByRole('article');
		expect(
			within(brackets).getByRole('link', { name: /^Type This/ })
		).toHaveAttribute('href', `/?kind=drill&id=${BACKEND_DRILLS[0]._id}`);
		// one paragraph: nothing to open
		expect(within(plus).queryByRole('button')).toBeNull();
	});

	it("keeps the twenty when the backend's lessons fail, with Try Again for the others", async () => {
		const user = userEvent.setup();
		const asked = serveDrills('fail');
		renderBrowse('/browse/?section=drills');

		expect(
			await screen.findByText(en.PAGES.BROWSE.DRILLS_BACKEND_ERROR)
		).toBeInTheDocument();
		expect(cardTitles()).toHaveLength(10);
		await user.click(screen.getByRole('button', { name: en.COMMON.RETRY }));

		await waitFor(() =>
			expect(
				asked.filter(({ pathname }) => pathname === '/api/typing/drills')
			).toHaveLength(2)
		);
		await waitFor(() =>
			expect(
				screen.queryByText(en.PAGES.BROWSE.DRILLS_BACKEND_ERROR)
			).toBeNull()
		);
	});

	it("says the lessons are loading on a page the backend's will fill, not that it has none", async () => {
		serveDrills('hold');
		renderBrowse('/browse/?section=drills&page=3');

		expect(
			await screen.findByText(en.PAGES.BROWSE.DRILLS_LOADING)
		).toBeInTheDocument();
		// the twenty are in (page 1 would show them), the backend's on their way
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(
			screen.queryByText(en.PAGES.BROWSE.DRILLS_NO_SUCH_PAGE, { exact: false })
		).toBeNull();
		expect(
			screen.getByText(en.PAGES.BROWSE.DRILLS_LOADING)
		).toBeInTheDocument();
	});

	it('says a page past the end has no lessons, with the first page', async () => {
		serveDrills();
		renderBrowse('/browse/?section=drills&page=9');

		expect(
			await screen.findByText(en.PAGES.BROWSE.DRILLS_NO_SUCH_PAGE, {
				exact: false,
			})
		).toBeInTheDocument();
		expect(
			screen.getByRole('link', { name: en.PAGES.BROWSE.FIRST_PAGE })
		).toHaveAttribute('href', '/browse/?section=drills#drills');
	});

	it('titles the lessons in French on the French page', async () => {
		await i18n.changeLanguage('fr');
		serveDrills();
		renderBrowse('/fr/browse/?section=drills');

		await waitFor(() =>
			expect(cardTitles()[0]).toBe(
				fr.TYPING.LESSON_NAME.replace('{{number}}', '1').replace(
					'{{title}}',
					DRILL_LESSONS[0].title.fr
				)
			)
		);
		expect(
			screen.getByRole('heading', { level: 2, name: fr.TYPING.KIND_DRILL })
		).toBeInTheDocument();
	});
});
