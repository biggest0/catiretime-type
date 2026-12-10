import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SectionBar } from '@/components/layout/header/SectionBar';
import { NAV_SECTIONS } from '@/constants/navigation';
import { PAGE_ROUTES } from '@/constants/routes';
import i18n from '@/i18n/config';
import fr from '@/i18n/fr/common.json';
import { localePath } from '@/i18n/languageAddress';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/**
 * Renders the section bar as it looks on one page.
 *
 * @param path - The address of the page.
 */
function renderAt(path: string) {
	renderWithProviders(<SectionBar />, { route: path });
}

describe('SectionBar', () => {
	it('links to every section in the list, in order', () => {
		renderAt(PAGE_ROUTES.HOME);

		const hrefs = screen
			.getAllByRole('link')
			.map((link) => link.getAttribute('href'));
		expect(hrefs).toEqual(NAV_SECTIONS.map(({ path }) => path));
	});

	it('marks the section of the current page', () => {
		renderAt(PAGE_ROUTES.HOME);

		expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	it('links to the French home page in French, current only at its own address (plan 4.6, CK)', async () => {
		await i18n.changeLanguage('fr');
		const frenchHome = localePath(PAGE_ROUTES.HOME, 'fr');

		renderAt(frenchHome);
		const home = screen.getByRole('link', { name: fr.NAVIGATION.HOME });
		expect(home).toHaveAttribute('href', frenchHome);
		expect(home).toHaveAttribute('aria-current', 'page');
	});

	it('marks the French home page not current on a page under it', async () => {
		await i18n.changeLanguage('fr');

		// a later section's French address, under /fr/
		renderAt(`${localePath(PAGE_ROUTES.HOME, 'fr')}later-section`);

		expect(
			screen.getByRole('link', { name: fr.NAVIGATION.HOME })
		).not.toHaveAttribute('aria-current');
	});

	it('marks no section on a page outside the list', () => {
		renderAt(PAGE_ROUTES.ACCOUNT);

		expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute(
			'aria-current'
		);
	});
});
