import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { SITE_URL } from '@/config/config';
import { SITE_NAME } from '@/constants/site';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import i18n from '@/i18n/config';
import { LANGUAGES } from '@/i18n/languages';
import { ROBOTS_NOINDEX, robotsDirective } from '@/utils/seo/robots';
// the real index.html, so the tests edit the tags the app actually ships
import indexHtml from '@/../index.html?raw';

const shippedHead = new DOMParser().parseFromString(indexHtml, 'text/html').head
	.innerHTML;

/**
 * Reads a tag's value from the current `<head>`.
 *
 * @param selector - CSS selector for the tag.
 * @param attr - The attribute to read (`content` for `<meta>`).
 * @returns The value, or `null` when the tag is missing.
 */
function headValue(selector: string, attr = 'content') {
	return document.head.querySelector(selector)?.getAttribute(attr) ?? null;
}

/**
 * Reads the values of every tag that matches, in page order.
 *
 * @param selector - CSS selector for the tags.
 * @returns Each tag's `content`.
 */
function headValues(selector: string) {
	return [...document.head.querySelectorAll(selector)].map((tag) =>
		tag.getAttribute('content')
	);
}

/**
 * Renders a page's `PageMeta` at an address, as the router would.
 *
 * @param ui - The `<PageMeta …/>` element.
 * @param url - The current address.
 * @returns RTL's render result.
 */
function renderAt(ui: ReactElement, url = '/') {
	return renderWithProviders(ui, { route: url });
}

/**
 * Reads the links to the page's versions in each language from the current
 * `<head>` (plan 4.6, CK).
 *
 * @returns Each link's address by its `hreflang`, e.g. `{ en: '…/', fr:
 *   '…/fr/', 'x-default': '…/' }`; `{}` when there are none.
 */
function languageVersions() {
	return Object.fromEntries(
		[...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map(
			(link) => [link.getAttribute('hreflang'), link.getAttribute('href')]
		)
	);
}

/** The home page's versions: every version lists them all, itself included. */
const HOME_VERSIONS = {
	en: `${SITE_URL}/`,
	fr: `${SITE_URL}/fr/`,
	// for a visitor whose language isn't in the list
	'x-default': `${SITE_URL}/`,
};

beforeEach(() => {
	document.head.innerHTML = shippedHead;
	document.title = document.head.querySelector('title')?.textContent ?? '';
});

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('PageMeta', () => {
	it("edits index.html's tags instead of adding second copies", () => {
		renderAt(<PageMeta title="Account" />);

		expect(document.title).toBe(`Account | ${SITE_NAME}`);
		for (const selector of [
			'title',
			'meta[name="description"]',
			'meta[name="robots"]',
			'link[rel="canonical"]',
			'meta[property="og:title"]',
			'meta[property="og:url"]',
		]) {
			expect(document.head.querySelectorAll(selector)).toHaveLength(1);
		}
		expect(headValue('meta[property="og:title"]')).toBe(
			`Account | ${SITE_NAME}`
		);
	});

	it("uses the page's description, or the home page's", () => {
		const { rerender } = renderAt(
			<PageMeta title="Account" description="Your account." />
		);
		expect(headValue('meta[name="description"]')).toBe('Your account.');

		rerender(<PageMeta title="Account" />);
		expect(headValue('meta[name="description"]')).toBe(en.SEO.HOME.DESCRIPTION);
	});

	it('keeps noindex pages out of search results', () => {
		renderAt(<PageMeta title="Sign in" noindex />);
		expect(headValue('meta[name="robots"]')).toBe(ROBOTS_NOINDEX);
	});

	// indexed once the site is open to search (SEARCH_INDEXING); until launch,
	// noindex like every page (plan 5.3c). The rule's own test covers both.
	it('lets other pages be indexed when the site is open to search', () => {
		renderAt(<PageMeta title="Home" />);
		expect(headValue('meta[name="robots"]')).toBe(robotsDirective(false));
	});

	it('builds the canonical URL from the address, without query or hash', () => {
		renderAt(<PageMeta title="Account" />, '/account?tab=stats#top');

		expect(headValue('link[rel="canonical"]', 'href')).toBe(
			`${SITE_URL}/account/`
		);
		expect(headValue('meta[property="og:url"]')).toBe(`${SITE_URL}/account/`);
	});

	it('follows the UI language', async () => {
		await i18n.changeLanguage('fr');
		renderAt(<PageMeta title="Compte" />);

		expect(headValue('meta[property="og:locale"]')).toBe('fr_CA');
		expect(headValues('meta[property="og:locale:alternate"]')).toEqual([
			'en_CA',
		]);
		expect(headValue('meta[name="description"]')).toBe(fr.SEO.HOME.DESCRIPTION);
	});

	it('links the home page to its version in every language (hreflang)', () => {
		renderAt(<PageMeta title="Home" />, '/');

		expect(languageVersions()).toEqual(HOME_VERSIONS);
	});

	it('lists the same versions on the French home page, itself included', async () => {
		await i18n.changeLanguage('fr');

		renderAt(<PageMeta title="Accueil" />, '/fr/');

		expect(languageVersions()).toEqual(HOME_VERSIONS);
		// its own version is the address it gives as canonical
		expect(headValue('link[rel="canonical"]', 'href')).toBe(HOME_VERSIONS.fr);
	});

	it('keeps one link per language when the page renders again', async () => {
		const { rerender } = renderAt(<PageMeta title="Home" />, '/');

		await i18n.changeLanguage('fr');
		rerender(<PageMeta title="Accueil" />);

		expect(
			document.head.querySelectorAll('link[rel="alternate"]')
		).toHaveLength(Object.keys(HOME_VERSIONS).length);
	});

	it.each([
		['a page with one address', '/account', false],
		['a noindex page, even at an address per language', '/fr/', true],
	])('lists no versions for %s', (_label, url, noindex) => {
		renderAt(<PageMeta title="Page" noindex={noindex} />, url);

		expect(languageVersions()).toEqual({});
	});

	it('removes the versions when the visitor moves to a page with one address', async () => {
		renderAt(
			<Routes>
				<Route
					path="/"
					element={
						<>
							<PageMeta title="Home" />
							<Link to="/login">Log in</Link>
						</>
					}
				/>
				<Route path="/login" element={<PageMeta title="Login" noindex />} />
			</Routes>
		);
		expect(languageVersions()).toEqual(HOME_VERSIONS);

		await userEvent.click(screen.getByRole('link', { name: 'Log in' }));

		expect(languageVersions()).toEqual({});
	});

	it('ships a link-preview language tag for every language in index.html', () => {
		// before the app runs: the first language, and the others as alternates
		const [first, ...others] = LANGUAGES.map(({ ogLocale }) => ogLocale);

		expect(headValue('meta[property="og:locale"]')).toBe(first);
		expect(headValues('meta[property="og:locale:alternate"]')).toEqual(others);
	});

	it("ships the home page's title in index.html", () => {
		// index.html can't read the translations, so it holds a copy
		expect(document.title).toBe(`${en.SEO.HOME.TITLE} | ${SITE_NAME}`);
	});

	it('ships the same default description in index.html as SEO.HOME.DESCRIPTION', () => {
		// index.html can't read the translations, so it holds a copy
		expect(headValue('meta[name="description"]')).toBe(en.SEO.HOME.DESCRIPTION);
	});
});
