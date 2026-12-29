import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { NavigationLinks } from '@/components/layout/navBar/NavigationLinks';
import { NAV_SECTIONS } from '@/constants/navigation';
import { PAGE_ROUTES } from '@/constants/routes';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { localePath } from '@/i18n/languageAddress';

// signed out unless a test signs in: Stats shows only then (plan 7.2e)
vi.mock('@/hooks/useAuth');
const session = fakeSession();

beforeEach(() => session.reset());

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/**
 * Renders the menu's section links as they look on one page.
 *
 * @param path - The address of the page.
 */
function renderAt(path: string) {
	renderWithProviders(<NavigationLinks />, { route: path });
}

// The section bar's checks until 0.7.1, when its links moved into the menu
// (owner: "the type browse stats and all the page navs become a hamburger
// sign")
describe('NavigationLinks', () => {
	it('links to every section in the list, in order', () => {
		session.signIn();
		renderAt(PAGE_ROUTES.HOME);

		const hrefs = screen
			.getAllByRole('link')
			.map((link) => link.getAttribute('href'));
		// each at the address the host serves: `/browse/`, not `/browse`
		expect(hrefs).toEqual(
			NAV_SECTIONS.map(({ path }) => localePath(path, 'en'))
		);
	});

	it('names the sections Type and Browse when signed out (plan D21)', () => {
		renderAt(PAGE_ROUTES.HOME);

		expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
			[en.NAVIGATION.TYPE, en.NAVIGATION.BROWSE]
		);
	});

	it('adds Stats once signed in (plan 7.2e)', () => {
		session.signIn();
		renderAt(PAGE_ROUTES.HOME);

		expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
			[en.NAVIGATION.TYPE, en.NAVIGATION.BROWSE, en.NAVIGATION.STATS]
		);
	});

	it('marks Stats on the Stats page', () => {
		session.signIn();
		renderAt(PAGE_ROUTES.STATS);

		expect(
			screen.getByRole('link', { name: en.NAVIGATION.STATS })
		).toHaveAttribute('aria-current', 'page');
	});

	it('marks the section of the current page', () => {
		renderAt(PAGE_ROUTES.HOME);

		expect(
			screen.getByRole('link', { name: en.NAVIGATION.TYPE })
		).toHaveAttribute('aria-current', 'page');
		expect(
			screen.getByRole('link', { name: en.NAVIGATION.BROWSE })
		).not.toHaveAttribute('aria-current');
	});

	it('marks Browse on the Browse page, and not Type', () => {
		renderAt(localePath(PAGE_ROUTES.BROWSE, 'en'));

		expect(
			screen.getByRole('link', { name: en.NAVIGATION.BROWSE })
		).toHaveAttribute('aria-current', 'page');
		expect(
			screen.getByRole('link', { name: en.NAVIGATION.TYPE })
		).not.toHaveAttribute('aria-current');
	});

	it('links to the French home page in French, current only at its own address (plan 4.6, CK)', async () => {
		await i18n.changeLanguage('fr');
		const frenchHome = localePath(PAGE_ROUTES.HOME, 'fr');

		renderAt(frenchHome);
		const type = screen.getByRole('link', { name: fr.NAVIGATION.TYPE });
		expect(type).toHaveAttribute('href', frenchHome);
		expect(type).toHaveAttribute('aria-current', 'page');
	});

	it('marks the French home page not current on the French Browse page, under it', async () => {
		await i18n.changeLanguage('fr');
		const frenchBrowse = localePath(PAGE_ROUTES.BROWSE, 'fr');

		// `/fr/browse/` starts with `/fr/`: only `end` keeps Type unmarked
		renderAt(frenchBrowse);

		expect(
			screen.getByRole('link', { name: fr.NAVIGATION.TYPE })
		).not.toHaveAttribute('aria-current');
		const browse = screen.getByRole('link', { name: fr.NAVIGATION.BROWSE });
		expect(browse).toHaveAttribute('href', frenchBrowse);
		expect(browse).toHaveAttribute('aria-current', 'page');
	});

	it('marks no section on a page outside the list', () => {
		renderAt(PAGE_ROUTES.ACCOUNT);

		for (const link of screen.getAllByRole('link')) {
			expect(link).not.toHaveAttribute('aria-current');
		}
	});
});
