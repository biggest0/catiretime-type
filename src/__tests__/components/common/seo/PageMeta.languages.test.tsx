import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { SITE_URL } from '@/config/config';
import i18n from '@/i18n/config';
// the real index.html, so the tests edit the tags the app actually ships
import indexHtml from '@/../index.html?raw';

// An app with a third language. The real list has two, which can't show
// whether a language's tag comes from the list or from an "English or
// French" test in the code.
vi.mock('@/i18n/languages', () => ({
	LANGUAGES: [
		{ code: 'en', name: 'English', ogLocale: 'en_CA' },
		{ code: 'fr', name: 'Français', ogLocale: 'fr_CA' },
		{ code: 'de', name: 'Deutsch', ogLocale: 'de_DE' },
	],
	// the first in the list, as in the real module
	DEFAULT_LANGUAGE: 'en',
}));

const shippedHead = new DOMParser().parseFromString(indexHtml, 'text/html').head
	.innerHTML;

/**
 * Reads the link-preview language tags from the current `<head>`.
 *
 * @returns The page's own locale, and the alternates in page order.
 */
function localeTags() {
	const values = (selector: string) =>
		[...document.head.querySelectorAll(selector)].map((tag) =>
			tag.getAttribute('content')
		);
	return {
		locale: values('meta[property="og:locale"]'),
		alternates: values('meta[property="og:locale:alternate"]'),
	};
}

beforeEach(() => {
	document.head.innerHTML = shippedHead;
});

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('PageMeta with three languages', () => {
	it('tags the page with its language and lists every other one', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<PageMeta title="Compte" />);

		expect(localeTags()).toEqual({
			locale: ['fr_CA'],
			alternates: ['en_CA', 'de_DE'],
		});
	});

	it('links the home page to its version in every language (plan 4.6, CK)', () => {
		renderWithProviders(<PageMeta title="Home" />);

		const versions = Object.fromEntries(
			[
				...document.head.querySelectorAll('link[rel="alternate"][hreflang]'),
			].map((link) => [
				link.getAttribute('hreflang'),
				link.getAttribute('href'),
			])
		);
		expect(versions).toEqual({
			en: `${SITE_URL}/`,
			fr: `${SITE_URL}/fr/`,
			de: `${SITE_URL}/de/`,
			'x-default': `${SITE_URL}/`,
		});
	});

	it('updates the tags when the language changes, without leftovers', async () => {
		await i18n.changeLanguage('fr');
		const { rerender } = renderWithProviders(<PageMeta title="Compte" />);

		await i18n.changeLanguage('en');
		rerender(<PageMeta title="Account" />);

		expect(localeTags()).toEqual({
			locale: ['en_CA'],
			alternates: ['fr_CA', 'de_DE'],
		});
	});
});
