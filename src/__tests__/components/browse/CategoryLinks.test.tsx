import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { CategoryLinks } from '@/components/browse/CategoryLinks';
import {
	ARTICLE_CATEGORIES,
	CATEGORY_KEYS,
} from '@/constants/articleCategories';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

/**
 * A key's text in a translation file.
 *
 * @param file - The file.
 * @param key - E.g. `'CATEGORY.WORLD'`.
 * @returns Its text.
 */
const textOf = (file: typeof en, key: string) =>
	key
		.split('.')
		.reduce<unknown>(
			(group, part) => (group as Record<string, unknown>)[part],
			file
		);

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('CategoryLinks', () => {
	it("lists All, then Çatire Time's categories in order, named (owner, 11f: Ba, Ca)", () => {
		renderWithProviders(<CategoryLinks current={null} />, {
			route: '/browse/',
		});

		const list = screen.getByRole('list', { name: en.PAGES.BROWSE.CATEGORIES });
		expect(
			within(list)
				.getAllByRole('link')
				.map((link) => link.textContent)
		).toEqual([
			en.CATEGORY.ALL,
			...ARTICLE_CATEGORIES.map((slug) => textOf(en, CATEGORY_KEYS[slug])),
		]);
	});

	it('has a name for every category in both languages', () => {
		for (const slug of ARTICLE_CATEGORIES) {
			expect(textOf(en, CATEGORY_KEYS[slug])).toEqual(expect.any(String));
			expect(textOf(fr, CATEGORY_KEYS[slug])).toEqual(expect.any(String));
		}
	});

	it("links each to its first page, in Browse's address (owner, 11f: 1a)", () => {
		renderWithProviders(<CategoryLinks current="world" />, {
			route: '/browse/?category=world&page=3',
		});

		expect(screen.getByRole('link', { name: en.CATEGORY.ALL })).toHaveAttribute(
			'href',
			'/browse/'
		);
		expect(
			screen.getByRole('link', { name: en.CATEGORY.SCIENCE })
		).toHaveAttribute('href', '/browse/?category=science');
	});

	it('marks the one shown, by more than colour', () => {
		renderWithProviders(<CategoryLinks current="world" />, {
			route: '/browse/',
		});

		const world = screen.getByRole('link', { name: en.CATEGORY.WORLD });
		expect(world).toHaveAttribute('aria-current', 'true');
		// underlined in Classic, bold in Modern
		expect(world).toHaveClass('current-item');
		expect(
			screen.getByRole('link', { name: en.CATEGORY.ALL })
		).not.toHaveAttribute('aria-current');
	});

	it('names them in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<CategoryLinks current={null} />, {
			route: '/fr/browse/',
		});

		expect(
			screen.getByRole('link', { name: fr.CATEGORY.LIFESTYLE })
		).toHaveAttribute('href', '/fr/browse/?category=lifestyle');
	});
});
