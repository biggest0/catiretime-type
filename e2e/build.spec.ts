import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { SEARCH_INDEXING, SITE_NAME } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { stubAnonymousVisitor } from './support/stubApi';

// Checks on the files the build ships, read from the running preview.

/**
 * The robots directive's start: every page says `noindex` until launch
 * (SEARCH_INDEXING, plan 5.3c). The full texts are checked by the rule's own
 * unit test (`robots.ts` can't be imported here: it uses the `@/` alias).
 */
const ROBOTS = SEARCH_INDEXING ? /^index,/ : /^noindex,/;

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test('the stylesheet embeds no font files', async ({ page }) => {
	// Small font files embedded as text made every visitor download scripts
	// no page uses (Gothic, Runic…) inside the CSS, before the first paint.
	// vite.config.ts keeps fonts as files (build.assetsInlineLimit).
	await page.goto('/');
	const href = await page
		.locator('link[rel="stylesheet"]')
		.first()
		.getAttribute('href');

	const stylesheet = await (await page.request.get(href!)).text();

	expect(stylesheet).toContain('@font-face');
	expect(stylesheet).not.toContain('data:font');
});

// GitHub Pages answers every address that has no file of its own (/login, a
// reload of /account) with the site's 404.html, or with its own "not found"
// page when there's none. The build copies the app's page there
// (vite.config.ts, notFoundPage). Read from dist/ itself: the preview answers
// a missing /404.html with index.html, so asking it would pass without one.
test('the host answers addresses without a file with the app', () => {
	const dist = new URL('../dist/', import.meta.url);

	const notFoundPage = readFileSync(new URL('404.html', dist), 'utf8');

	expect(notFoundPage).toBe(readFileSync(new URL('index.html', dist), 'utf8'));
});

// What a search engine gets before any JavaScript runs: the build writes one
// HTML file per page with an address per language (plan 4.6, CK), and the
// server answers each address with its own (`/fr/` → dist/fr/index.html).
/**
 * Each page with an address per language: its group in `SEO` (title and
 * description), then its English and French addresses, written out.
 */
const LOCALIZED = [
	['HOME', '/', '/fr/'],
	['PRACTICE', '/practice/', '/fr/practice/'],
	['ARTICLES', '/articles/', '/fr/articles/'],
	['LIBRARY', '/library/', '/fr/library/'],
	['QUOTES', '/quotes/', '/fr/quotes/'],
] as const;

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	for (const [group, enAddress, frAddress] of LOCALIZED) {
		for (const [path, lang, texts] of [
			[enAddress, 'en', en],
			[frAddress, 'fr', fr],
		] as const) {
			test(`${path} is served in its language, linked to the other versions`, async ({
				page,
			}) => {
				const response = await page.goto(path);

				expect(response?.status()).toBe(200);
				await expect(page.locator('html')).toHaveAttribute('lang', lang);
				await expect(page).toHaveTitle(
					`${texts.SEO[group].TITLE} | ${SITE_NAME}`
				);
				await expect(page.locator('meta[name="description"]')).toHaveAttribute(
					'content',
					texts.SEO[group].DESCRIPTION
				);
				// noindex until launch (SEARCH_INDEXING, plan 5.3c): Google may
				// not run a noindex page's JavaScript, so this copy is the one
				// that counts
				await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
					'content',
					ROBOTS
				);
				const canonical = await page
					.locator('link[rel="canonical"]')
					.getAttribute('href');
				expect(new URL(canonical!).pathname).toBe(path);
				// every version, this one included, and the default
				const versions = await page
					.locator('link[rel="alternate"][hreflang]')
					.evaluateAll((links) =>
						links.map((link) => [
							link.getAttribute('hreflang'),
							new URL(link.getAttribute('href')!).pathname,
						])
					);
				expect(versions).toEqual([
					['en', enAddress],
					['fr', frAddress],
					['x-default', enAddress],
				]);
			});
		}
	}
});

// Crawlers that do run the page see the same directive once the app has
// set the page's tags (PageMeta), so the two never disagree.
test('the running app keeps the robots directive the HTML shipped', async ({
	page,
}) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

	await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
		'content',
		ROBOTS
	);
});
