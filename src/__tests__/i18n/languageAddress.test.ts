import { describe, expect, it } from 'vitest';

import { LOCALIZED_PAGES, PAGE_ROUTES } from '@/constants/routes';
import { languageFromAddress, localePath } from '@/i18n/languageAddress';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/i18n/languages';

// A localized page has an address per language: the default language's is
// the page's own path, every other language adds its code as a folder in
// front (plan 4.6, CK). Every other page has one address.

/** Every language but the default: the ones with a folder. */
const FOLDER_LANGUAGES = LANGUAGES.map(({ code }) => code).filter(
	(code) => code !== DEFAULT_LANGUAGE
);

describe('DEFAULT_LANGUAGE', () => {
	it('is the first language in the list, English', () => {
		expect(DEFAULT_LANGUAGE).toBe(LANGUAGES[0].code);
		expect(DEFAULT_LANGUAGE).toBe('en');
	});
});

describe('LOCALIZED_PAGES', () => {
	it('lists the home page and the four sections, the pages meant for search', () => {
		expect(LOCALIZED_PAGES).toEqual([
			PAGE_ROUTES.HOME,
			PAGE_ROUTES.PRACTICE,
			PAGE_ROUTES.ARTICLES,
			PAGE_ROUTES.LIBRARY,
			PAGE_ROUTES.QUOTES,
		]);
	});

	it('lists pages the app has, by their plain path', () => {
		expect(Object.values(PAGE_ROUTES)).toEqual(
			expect.arrayContaining([...LOCALIZED_PAGES])
		);
	});

	it("gives no page a path a language's folder would take", () => {
		for (const code of FOLDER_LANGUAGES) {
			for (const path of Object.values(PAGE_ROUTES)) {
				expect(path).not.toBe(`/${code}`);
				expect(path.startsWith(`/${code}/`)).toBe(false);
			}
		}
	});
});

describe('languageFromAddress', () => {
	it("gives the default language for a localized page's own path", () => {
		expect(languageFromAddress(PAGE_ROUTES.HOME)).toBe(DEFAULT_LANGUAGE);
	});

	it.each(FOLDER_LANGUAGES)(
		"gives %s for the home page in that language's folder",
		(code) => {
			expect(languageFromAddress(`/${code}/`)).toBe(code);
			// the browser's address may lack the closing slash
			expect(languageFromAddress(`/${code}`)).toBe(code);
		}
	);

	it.each(FOLDER_LANGUAGES)(
		"gives %s for a section in that language's folder, with or without the closing slash",
		(code) => {
			expect(languageFromAddress(`/${code}/practice/`)).toBe(code);
			expect(languageFromAddress(`/${code}/practice`)).toBe(code);
			expect(languageFromAddress('/practice/')).toBe(DEFAULT_LANGUAGE);
		}
	);

	it.each([
		['the login page', PAGE_ROUTES.LOGIN],
		['the account page', PAGE_ROUTES.ACCOUNT],
		['an emailed link', PAGE_ROUTES.VERIFY_EMAIL],
		['a page with a parameter', '/reset-password/token123'],
	])("gives nothing for %s: the visitor's language shows", (_label, path) => {
		expect(languageFromAddress(path)).toBeNull();
	});

	it.each([
		['a page with one address, in a folder', '/fr/login'],
		['an unknown page in a folder', '/fr/nope'],
		['the default language as a folder', '/en/'],
		['the default language as a folder, no slash', '/en'],
		['a folder in capitals', '/FR/'],
		['a path that only starts like a folder', '/french'],
		['a region code', '/fr-ca/'],
	])('gives nothing for %s', (_label, path) => {
		expect(languageFromAddress(path)).toBeNull();
	});
});

describe('localePath', () => {
	it("gives the default language the page's own path", () => {
		expect(localePath(PAGE_ROUTES.HOME, DEFAULT_LANGUAGE)).toBe('/');
	});

	it.each(FOLDER_LANGUAGES)("puts %s's home page in its folder", (code) => {
		expect(localePath(PAGE_ROUTES.HOME, code)).toBe(`/${code}/`);
	});

	it.each(FOLDER_LANGUAGES)(
		"takes an address in %s's folder to the default language",
		(code) => {
			expect(localePath(`/${code}/`, DEFAULT_LANGUAGE)).toBe('/');
			expect(localePath(`/${code}`, DEFAULT_LANGUAGE)).toBe('/');
		}
	);

	it('keeps an address already in the language', () => {
		expect(localePath('/fr/', 'fr')).toBe('/fr/');
	});

	// the build writes each version as a folder's index.html, and the host
	// redirects the address without the slash to it (`/fr` → `/fr/`, plan 5.5)
	it('gives a section the address the host serves, with a closing slash', () => {
		expect(localePath(PAGE_ROUTES.PRACTICE, DEFAULT_LANGUAGE)).toBe(
			'/practice/'
		);
		expect(localePath(PAGE_ROUTES.PRACTICE, 'fr')).toBe('/fr/practice/');
		expect(localePath('/fr/practice', DEFAULT_LANGUAGE)).toBe('/practice/');
		expect(localePath('/practice/', 'fr')).toBe('/fr/practice/');
	});

	it.each([
		['the login page', PAGE_ROUTES.LOGIN],
		['a page with a parameter', '/reset-password/token123'],
	])('leaves %s, which has one address, as it is', (_label, path) => {
		for (const { code } of LANGUAGES) {
			expect(localePath(path, code)).toBe(path);
		}
	});

	it('gives every localized page an address that shows its language', () => {
		for (const page of LOCALIZED_PAGES) {
			for (const { code } of LANGUAGES) {
				expect(languageFromAddress(localePath(page, code))).toBe(code);
			}
		}
	});
});
