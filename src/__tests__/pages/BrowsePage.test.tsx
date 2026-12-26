import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import BrowsePage from '@/pages/BrowsePage';
import type { ArticleInfoDTO } from '@/types/articleDto';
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

	it('is headed News, with its sentence, and the navigator links to it (owner, 11f)', async () => {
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
		expect(
			within(nav).getByRole('link', { name: en.PAGES.BROWSE.ARTICLE.TITLE })
		).toHaveAttribute('href', `/browse/#${heading.id}`);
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
