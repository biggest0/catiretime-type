import { LOCALIZED_PAGES, PAGE_ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import { localePath } from '@/i18n/languageAddress';
import { LANGUAGES } from '@/i18n/languages';
import { resources } from '@/i18n/resources';
import { robotsDirective } from '@/utils/seo/robots';
import {
	absoluteUrl,
	canonicalPath,
	languageVersions,
} from '@/utils/seo/urlUtils';

// Build time only: vite.config.ts's `languagePages` plugin calls this with
// the built index.html and writes each file it returns. The app never
// imports it. Each page with an address per language gets its own HTML in
// each language (`dist/fr/index.html`), so the host answers `/fr/` with the
// French page before any JavaScript runs: what search engines index (plan
// 4.6, CK). PageMeta keeps the same tags right once the app runs.

/**
 * Each localized page's group in the translations' `SEO`, which holds its
 * title and description. A page added to `LOCALIZED_PAGES` without its
 * group here is a type error.
 */
const PAGE_SEO = {
	[PAGE_ROUTES.HOME]: 'HOME',
	[PAGE_ROUTES.PRACTICE]: 'PRACTICE',
	[PAGE_ROUTES.ARTICLES]: 'ARTICLES',
	[PAGE_ROUTES.LIBRARY]: 'LIBRARY',
	[PAGE_ROUTES.QUOTES]: 'QUOTES',
} as const satisfies Record<
	(typeof LOCALIZED_PAGES)[number],
	keyof (typeof resources)['en']['common']['SEO']
>;

/** The tags that differ between a page's language versions. */
export interface PageTags {
	/** `<html lang>`. */
	language: string;
	/** The full title: the page's own, then ` | ` and `SITE_NAME`. */
	title: string;
	description: string;
	/** The robots directive (`robotsDirective`). */
	robots: string;
	/** The page's absolute address: its canonical and `og:url`. */
	url: string;
	ogLocale: string;
	/** The other languages' `og:locale` values. */
	ogLocaleAlternates: string[];
	/** `[hreflang, absolute URL]` pairs (`languageVersions`). */
	versions: [string, string][];
}

/**
 * Escapes text for an HTML attribute value or an element's text.
 *
 * @param text - The text, e.g. a translated title.
 * @returns It with `&`, `<`, `>` and `"` written as entities.
 */
function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

/**
 * Replaces the one tag a pattern finds in the page.
 *
 * @param html - The page.
 * @param pattern - The tag, as written in index.html (attributes in order).
 * @param replacement - The HTML to put in its place.
 * @param name - The tag's name, for the error.
 * @returns The page with the tag replaced.
 * @throws When there's none or several: index.html changed shape, and the
 *   build stops rather than ship a page with the wrong tags.
 */
function replaceOne(
	html: string,
	pattern: RegExp,
	replacement: string,
	name: string
): string {
	const found = html.match(new RegExp(pattern.source, 'g'))?.length ?? 0;
	if (found !== 1) {
		throw new Error(
			`index.html should have exactly one ${name} (found ${found}): the build writes each language's page from it`
		);
	}
	// a function, so a `$` in the text is never read as a pattern
	return html.replace(pattern, () => replacement);
}

/**
 * One page's HTML: index.html with its language, title, description,
 * robots directive, addresses and language tags replaced, and its `hreflang` links added
 * after the canonical. Everything else stays as it was.
 *
 * @param template - The built index.html.
 * @param tags - The page's tags.
 * @returns The page's HTML.
 */
export function pageHtml(template: string, tags: PageTags): string {
	const meta = (attr: string, key: string, content: string) =>
		`<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
	// the indentation of index.html's head
	const nextLine = '\n\t\t';

	// the alternates index.html ships (and any hreflang links) go first: the
	// page's own are written below
	let html = template
		.replace(/\s*<meta\s+property="og:locale:alternate"[^>]*>/g, '')
		.replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*>/g, '');

	html = replaceOne(
		html,
		/<html lang="[^"]*">/,
		`<html lang="${escapeHtml(tags.language)}">`,
		'<html lang>'
	);
	html = replaceOne(
		html,
		/<title>[^<]*<\/title>/,
		`<title>${escapeHtml(tags.title)}</title>`,
		'<title>'
	);
	html = replaceOne(
		html,
		/<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
		meta('name', 'description', tags.description),
		'description'
	);
	html = replaceOne(
		html,
		/<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
		meta('name', 'robots', tags.robots),
		'robots'
	);
	html = replaceOne(
		html,
		/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
		[
			`<link rel="canonical" href="${escapeHtml(tags.url)}" />`,
			...tags.versions.map(
				([hreflang, href]) =>
					`<link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(href)}" />`
			),
		].join(nextLine),
		'canonical'
	);
	html = replaceOne(
		html,
		/<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/,
		[
			meta('property', 'og:locale', tags.ogLocale),
			...tags.ogLocaleAlternates.map((locale) =>
				meta('property', 'og:locale:alternate', locale)
			),
		].join(nextLine),
		'og:locale'
	);
	html = replaceOne(
		html,
		/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
		meta('property', 'og:title', tags.title),
		'og:title'
	);
	html = replaceOne(
		html,
		/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
		meta('property', 'og:description', tags.description),
		'og:description'
	);
	html = replaceOne(
		html,
		/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
		meta('property', 'og:url', tags.url),
		'og:url'
	);
	return html;
}

/**
 * Every page with an address per language, in every language, as the
 * build writes them.
 *
 * @param template - The built index.html.
 * @returns One file per page and language: its path in `dist/` and its
 *   HTML. Example: `index.html` (English), `fr/index.html` (French).
 */
export function languagePages(
	template: string
): { fileName: string; html: string }[] {
	return LOCALIZED_PAGES.flatMap((page) =>
		LANGUAGES.map(({ code, ogLocale }) => {
			const address = localePath(page, code);
			const { TITLE, DESCRIPTION } = resources[code].common.SEO[PAGE_SEO[page]];
			const title = `${TITLE} | ${SITE_NAME}`;

			return {
				// `/` → index.html, `/fr/` → fr/index.html: the file the host
				// answers each address with
				fileName: `${canonicalPath(address).slice(1)}index.html`,
				html: pageHtml(template, {
					language: code,
					title,
					description: DESCRIPTION,
					// noindex everywhere until launch (SEARCH_INDEXING)
					robots: robotsDirective(false),
					url: absoluteUrl(address),
					ogLocale,
					ogLocaleAlternates: LANGUAGES.filter(
						(language) => language.code !== code
					).map((language) => language.ogLocale),
					versions: languageVersions(address),
				}),
			};
		})
	);
}
