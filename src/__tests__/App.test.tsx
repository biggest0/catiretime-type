import {
	getDefaultNormalizer,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderApp } from '@/__tests__/helpers/renderApp';
import { PAGE_ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import { languageFromAddress, localePath } from '@/i18n/languageAddress';
import { LANGUAGES } from '@/i18n/languages';

// Lets one test make the home page crash, as a bug would. The flag is
// created with vi.hoisted because vi.mock runs before the file's other code.
const homePage = vi.hoisted(() => ({ crashes: false }));
vi.mock('@/pages/HomePage', async (importOriginal) => {
	const actual = await importOriginal<{ default: ComponentType }>();
	return {
		default: function HomeOrCrash() {
			if (homePage.crashes) throw new Error('render bug');
			return <actual.default />;
		},
	};
});

// The same for the footer: a part of every page's frame, outside the pages.
const footer = vi.hoisted(() => ({ crashes: false }));
vi.mock('@/components/layout/footer/Footer', async (importOriginal) => {
	const actual = await importOriginal<{ Footer: ComponentType }>();
	return {
		Footer: function FooterOrCrash() {
			if (footer.crashes) throw new Error('render bug in the frame');
			return <actual.Footer />;
		},
	};
});

beforeEach(() => {
	// jsdom doesn't scroll; ScrollToTop calls this after each navigation
	vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(async () => {
	homePage.crashes = false;
	footer.crashes = false;
	window.history.pushState({}, '', '/');
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/**
 * The language of every link on the page that leads to a page with an
 * address per language (plan 4.6, CK). A link marked as being in another
 * language than the page's (the line offering the visitor's own) is left
 * out: going to another language is its job.
 *
 * @returns One language per such link, in page order. Example: `['fr',
 *   'fr']` for the wordmark, in the brand row's two versions (the menu's
 *   links show only while it's open; the house icon went in 0.7.1).
 */
function languagesOfLinks() {
	const pageLanguage = document.documentElement.lang;
	return [...document.querySelectorAll('a[href^="/"]')]
		.filter((link) => {
			const language = link.closest('[lang]')?.getAttribute('lang');
			return language === pageLanguage;
		})
		.map((link) => link.getAttribute('href') ?? '')
		.map((href) =>
			languageFromAddress(new URL(href, window.location.origin).pathname)
		)
		.filter((language) => language !== null);
}

describe('App', () => {
	it('shows the home page, between the header and the footer', () => {
		renderApp('/');

		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.HOME.TITLE })
		).toBeInTheDocument();
		expect(screen.getByRole('banner')).toBeInTheDocument();
		expect(screen.getByRole('main')).toBeInTheDocument();
		expect(screen.getByRole('contentinfo')).toBeInTheDocument();
	});

	it.each(LANGUAGES.map(({ code }) => code))(
		'shows the home page in %s at its own address',
		(code) => {
			renderApp(localePath(PAGE_ROUTES.HOME, code));

			expect(document.documentElement.lang).toBe(code);
			expect(
				screen.getByRole('heading', {
					level: 1,
					name: i18n.getFixedT(code)('SEO.HOME.TITLE'),
				})
			).toBeInTheDocument();
		}
	);

	// the catalogue: a section per kind of text with texts, the articles'
	// (News) so far, and the navigator to them (plan D21, 11f)
	it.each(LANGUAGES.map(({ code }) => code))(
		'shows the Browse page in %s at its own address, with its News section',
		async (code) => {
			// the list's request, answered with no articles
			vi.spyOn(globalThis, 'fetch').mockImplementation(
				async () =>
					new Response(JSON.stringify({ articles: [], count: 0 }), {
						headers: { 'Content-Type': 'application/json' },
					})
			);
			const t = i18n.getFixedT(code);
			const title = t('SEO.BROWSE.TITLE');
			renderApp(localePath(PAGE_ROUTES.BROWSE, code));

			expect(
				await screen.findByRole('heading', { level: 1, name: title })
			).toBeInTheDocument();
			expect(document.documentElement.lang).toBe(code);
			// French keeps its no-break space before a colon
			expect(
				screen.getByText(t('SEO.BROWSE.DESCRIPTION'), {
					normalizer: getDefaultNormalizer({ collapseWhitespace: false }),
				})
			).toBeInTheDocument();
			// the sections with texts (owner, 11f: Aa): News, and its link
			expect(
				screen
					.getAllByRole('heading', { level: 2 })
					.map((heading) => heading.textContent)
			).toEqual([t('PAGES.BROWSE.ARTICLE.TITLE')]);
			expect(
				within(
					screen.getByRole('navigation', { name: t('PAGES.BROWSE.SECTIONS') })
				).getByRole('link', { name: t('PAGES.BROWSE.ARTICLE.TITLE') })
			).toBeInTheDocument();
			await waitFor(() =>
				expect(document.title).toBe(`${title} | ${SITE_NAME}`)
			);
			// its own description, not the home page's (PageMeta's default)
			expect(
				document
					.querySelector('meta[name="description"]')
					?.getAttribute('content')
			).toBe(t('SEO.BROWSE.DESCRIPTION'));
		}
	);

	it.each([
		['the default language as a folder', '/en/'],
		['a language folder in capitals', '/FR/'],
		['a page with one address, in a folder', '/fr/login'],
	])('shows the not-found page for %s', async (_label, path) => {
		renderApp(path);

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: en.PAGES.NOT_FOUND.TITLE,
			})
		).toBeInTheDocument();
	});

	it.each([
		['the French home page', localePath(PAGE_ROUTES.HOME, 'fr')],
		['a page with one address', PAGE_ROUTES.LOGIN],
		['the not-found page', '/no-such-page'],
	])(
		'keeps every link to a page with an address per language in French on %s',
		async (_label, path) => {
			await i18n.changeLanguage('fr');

			renderApp(path);
			// the page's own heading: a lazy page arrives a moment later
			await screen.findByRole('heading', { level: 1 });

			const languages = languagesOfLinks();
			// the wordmark, in both versions of the brand row
			expect(languages.length).toBeGreaterThanOrEqual(2);
			expect(new Set(languages)).toEqual(new Set(['fr']));
		}
	);

	it("translates the home page in place from the header's language menu", async () => {
		renderApp('/');

		await userEvent.click(screen.getByRole('button', { name: 'Language' }));
		await userEvent.click(
			await screen.findByRole('menuitemradio', { name: /Français/ })
		);

		// the French address, the French page, and focus not moved to it
		expect(window.location.pathname).toBe(localePath(PAGE_ROUTES.HOME, 'fr'));
		const heading = screen.getByRole('heading', {
			level: 1,
			name: i18n.getFixedT('fr')('SEO.HOME.TITLE'),
		});
		expect(heading).not.toHaveFocus();
	});

	it('loads a page on demand', async () => {
		// the login page: the account page now waits for the session check,
		// which these tests don't run (RequireAuth.test.tsx covers it)
		renderApp('/login');

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: en.PAGES.LOGIN.TITLE,
			})
		).toBeInTheDocument();
	});

	it('shows the not-found page for an unknown address, with a way home', async () => {
		renderApp('/no-such-page');

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: 'This page wandered off',
			})
		).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole('link', { name: en.PAGES.NOT_FOUND.HOME })
		);

		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.HOME.TITLE })
		).toBeInTheDocument();
	});

	it('after a page crashes, a link in the header still opens the next page', async () => {
		// React and the boundary both log the caught error
		vi.spyOn(console, 'error').mockImplementation(() => {});
		homePage.crashes = true;
		renderApp('/');
		expect(screen.getByText("This page didn't load.")).toBeInTheDocument();

		// signed out, the header's account icon links to the login page (one
		// in each version of the brand row: jsdom draws no CSS)
		await userEvent.click(screen.getAllByRole('link', { name: 'Log In' })[0]);

		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: en.PAGES.LOGIN.TITLE,
			})
		).toBeInTheDocument();
		expect(
			screen.queryByText("This page didn't load.")
		).not.toBeInTheDocument();
	});

	it('shows the reload message, not a blank page, when the frame crashes', () => {
		// React and the boundary both log the caught error
		vi.spyOn(console, 'error').mockImplementation(() => {});
		footer.crashes = true;

		renderApp('/');

		// the header and footer are gone with the frame, but the visitor is
		// told what happened and can reload
		expect(screen.getByText("This page didn't load.")).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
	});

	it('draws the frame again when the visitor goes Back after it crashed', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		renderApp('/');
		// the frame breaks on the next page. A link, so the router gives that
		// page its own history entry (entries pushed by hand all share one key)
		footer.crashes = true;
		await userEvent.click(screen.getAllByRole('link', { name: 'Log In' })[0]);
		expect(
			await screen.findByText("This page didn't load.")
		).toBeInTheDocument();
		expect(screen.queryByRole('banner')).not.toBeInTheDocument();

		// whatever broke the frame there isn't on the page before
		footer.crashes = false;
		window.history.back();

		expect(await screen.findByRole('banner')).toBeInTheDocument();
		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.HOME.TITLE })
		).toBeInTheDocument();
	});
});
