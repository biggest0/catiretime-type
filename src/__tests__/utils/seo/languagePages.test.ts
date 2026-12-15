import { describe, expect, it } from 'vitest';

import { SITE_URL } from '@/config/config';
import { SITE_NAME } from '@/constants/site';
import { LANGUAGES } from '@/i18n/languages';
import { resources } from '@/i18n/resources';
import { languagePages, pageHtml } from '@/utils/seo/languagePages';
import { ROBOTS_NOINDEX, robotsDirective } from '@/utils/seo/robots';
// the real index.html: the build rewrites the tags it ships
import indexHtml from '@/../index.html?raw';

// The build writes one HTML file per page with an address per language, so
// the host answers `/fr/` with the French page before any JavaScript runs:
// what search engines index (plan 4.6, CK).

/**
 * Reads the tags a search engine reads from one built page.
 *
 * @param html - The page's HTML.
 * @returns The page's language and SEO tags; `versions` is each `hreflang`
 *   link's address by its language.
 */
function tagsOf(html: string) {
	const page = new DOMParser().parseFromString(html, 'text/html');
	const value = (selector: string, attr = 'content') =>
		[...page.querySelectorAll(selector)].map((tag) => tag.getAttribute(attr));
	return {
		lang: page.documentElement.lang,
		title: page.title,
		description: value('meta[name="description"]'),
		robots: value('meta[name="robots"]'),
		canonical: value('link[rel="canonical"]', 'href'),
		ogUrl: value('meta[property="og:url"]'),
		ogTitle: value('meta[property="og:title"]'),
		ogDescription: value('meta[property="og:description"]'),
		ogLocale: value('meta[property="og:locale"]'),
		ogLocaleAlternates: value('meta[property="og:locale:alternate"]'),
		versions: Object.fromEntries(
			[...page.querySelectorAll('link[rel="alternate"][hreflang]')].map(
				(link) => [link.getAttribute('hreflang'), link.getAttribute('href')]
			)
		),
	};
}

/**
 * Each page with an address per language: its group in `SEO` (title and
 * description), then its English and French addresses, written out.
 */
const PAGES = [
	['HOME', '/', '/fr/'],
	['PRACTICE', '/practice/', '/fr/practice/'],
	['ARTICLES', '/articles/', '/fr/articles/'],
	['LIBRARY', '/library/', '/fr/library/'],
	['QUOTES', '/quotes/', '/fr/quotes/'],
] as const;

describe('languagePages', () => {
	const pages = languagePages(indexHtml);

	it('writes each page once per language, at its address', () => {
		expect(pages.map(({ fileName }) => fileName)).toEqual(
			// `/fr/practice/` → fr/practice/index.html: the file the host
			// answers that address with
			PAGES.flatMap(([, ...addresses]) =>
				addresses.map((address) => `${address.slice(1)}index.html`)
			)
		);
	});

	it.each(
		PAGES.flatMap(([group, enAddress, frAddress]) =>
			LANGUAGES.map(({ code, ogLocale }) => ({
				group,
				code,
				ogLocale,
				address: code === 'fr' ? frAddress : enAddress,
				// every version lists them all, itself included
				versions: {
					en: `${SITE_URL}${enAddress}`,
					fr: `${SITE_URL}${frAddress}`,
					'x-default': `${SITE_URL}${enAddress}`,
				},
			}))
		)
	)(
		'gives $address its own language, texts and addresses',
		({ group, code, ogLocale, address, versions }) => {
			const { html } = pages.find(
				({ fileName }) => fileName === `${address.slice(1)}index.html`
			)!;
			const { TITLE, DESCRIPTION } = resources[code].common.SEO[group];
			const url = `${SITE_URL}${address}`;

			expect(tagsOf(html)).toEqual({
				lang: code,
				title: `${TITLE} | ${SITE_NAME}`,
				description: [DESCRIPTION],
				// noindex until launch (SEARCH_INDEXING, plan 5.3c)
				robots: [robotsDirective(false)],
				canonical: [url],
				ogUrl: [url],
				ogTitle: [`${TITLE} | ${SITE_NAME}`],
				ogDescription: [DESCRIPTION],
				ogLocale: [ogLocale],
				ogLocaleAlternates: LANGUAGES.filter(
					(language) => language.code !== code
				).map((language) => language.ogLocale),
				versions,
			});
		}
	);

	it('leaves the rest of index.html as it is', () => {
		const body = (html: string) => html.slice(html.indexOf('<body'));
		const scripts = (html: string) => html.match(/<script/g)?.length;

		for (const { html } of pages) {
			expect(body(html)).toBe(body(indexHtml));
			// the theme script and the app's entry
			expect(scripts(html)).toBe(scripts(indexHtml));
			expect(html).toContain('<meta name="referrer" content="no-referrer" />');
		}
	});
});

describe('pageHtml', () => {
	const tags = {
		language: 'fr',
		title: 'Titre',
		description: 'Description',
		robots: ROBOTS_NOINDEX,
		url: `${SITE_URL}/fr/`,
		ogLocale: 'fr_CA',
		ogLocaleAlternates: ['en_CA'],
		versions: [['fr', `${SITE_URL}/fr/`]] satisfies [string, string][],
	};

	it('escapes the texts it writes into the page', () => {
		const html = pageHtml(indexHtml, {
			...tags,
			title: 'A "quoted" <b>title</b> & more',
			description: 'Say "hi" <now>',
		});

		const parsed = tagsOf(html);
		expect(parsed.title).toBe('A "quoted" <b>title</b> & more');
		expect(parsed.description).toEqual(['Say "hi" <now>']);
		expect(html).not.toContain('<b>title</b>');
	});

	it("writes the robots directive it is given, in place of index.html's", () => {
		expect(tagsOf(pageHtml(indexHtml, tags)).robots).toEqual([ROBOTS_NOINDEX]);
	});

	it('stops the build when index.html no longer has a tag it rewrites', () => {
		const withoutCanonical = indexHtml.replace(
			/<link rel="canonical"[^>]*>/,
			''
		);

		expect(() => pageHtml(withoutCanonical, tags)).toThrow(/canonical/);
	});
});
