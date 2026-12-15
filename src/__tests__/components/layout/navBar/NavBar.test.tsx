import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { NavBar } from '@/components/layout/navBar/NavBar';
import { APP_VERSION } from '@/config/config';
import { PAGE_ROUTES } from '@/constants/routes';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { localePath } from '@/i18n/languageAddress';

// signed out unless a test signs in
vi.mock('@/hooks/useAuth');
const session = fakeSession();

beforeEach(() => session.reset());

afterEach(async () => {
	vi.restoreAllMocks();
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/** The media query `NavBar` listens to: Tailwind's `md` breakpoint. */
const MD_UP = '(min-width: 48rem)';

type MediaListener = (event: { matches: boolean }) => void;

/**
 * Replaces `matchMedia` with a fake screen that starts narrow and can be
 * widened. Every other query (the OS theme) reports no match.
 *
 * @returns A function that widens the screen to `md` and tells the `md`
 *   listeners, as the browser does when a tablet turns sideways.
 */
function mockNarrowScreen(): () => void {
	const mdListeners = new Set<MediaListener>();
	let isMdUp = false;

	vi.spyOn(window, 'matchMedia').mockImplementation(
		(query: string) =>
			({
				get matches() {
					return query === MD_UP && isMdUp;
				},
				media: query,
				addEventListener: (_type: string, listener: MediaListener) => {
					if (query === MD_UP) mdListeners.add(listener);
				},
				removeEventListener: (_type: string, listener: MediaListener) => {
					mdListeners.delete(listener);
				},
			}) as unknown as MediaQueryList
	);

	return () => {
		isMdUp = true;
		mdListeners.forEach((listener) => listener({ matches: true }));
	};
}

/**
 * Renders the top row on the home page and opens the mobile menu.
 *
 * @returns The menu dialog.
 */
async function openMenu() {
	renderWithProviders(<NavBar />);
	await userEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
	return screen.findByRole('dialog', { name: 'Navigation menu' });
}

describe('NavBar mobile menu', () => {
	it('opens a named menu with the sections, the account link and the version', async () => {
		mockNarrowScreen();
		const menu = await openMenu();

		// the home page is the current one
		expect(
			within(menu).getByRole('link', { name: en.NAVIGATION.TYPE })
		).toHaveAttribute('aria-current', 'page');
		expect(
			within(menu).getByRole('link', { name: en.NAVIGATION.BROWSE })
		).not.toHaveAttribute('aria-current');
		// Stats is for signed-in visitors only (plan 7.2e)
		expect(
			within(menu).queryByRole('link', { name: en.NAVIGATION.STATS })
		).not.toBeInTheDocument();
		expect(within(menu).getByRole('link', { name: 'Log In' })).toBeVisible();
		expect(within(menu).getByText(APP_VERSION)).toBeInTheDocument();
	});

	it('adds Stats to the sections once signed in (plan 7.2e)', async () => {
		mockNarrowScreen();
		session.signIn();
		const menu = await openMenu();

		expect(
			within(menu).getByRole('link', { name: en.NAVIGATION.STATS })
		).toHaveAttribute('href', PAGE_ROUTES.STATS);
		expect(within(menu).getByRole('link', { name: 'Account' })).toBeVisible();
	});

	it("links to the sections in the visitor's language (plan 4.6, CK)", async () => {
		mockNarrowScreen();
		await i18n.changeLanguage('fr');
		renderWithProviders(<NavBar />, {
			route: localePath(PAGE_ROUTES.HOME, 'fr'),
		});

		await userEvent.click(
			screen.getByRole('button', { name: fr.NAVIGATION.TOGGLE_MENU })
		);
		const menu = await screen.findByRole('dialog', {
			name: fr.NAVIGATION.MENU_LABEL,
		});

		const type = within(menu).getByRole('link', { name: fr.NAVIGATION.TYPE });
		expect(type).toHaveAttribute('href', localePath(PAGE_ROUTES.HOME, 'fr'));
		expect(type).toHaveAttribute('aria-current', 'page');
		expect(
			within(menu).getByRole('link', { name: fr.NAVIGATION.BROWSE })
		).toHaveAttribute('href', localePath(PAGE_ROUTES.BROWSE, 'fr'));
	});

	it('tells screen readers that its button opens a dialog, and when', async () => {
		mockNarrowScreen();
		renderWithProviders(<NavBar />);
		const menuButton = screen.getByRole('button', { name: 'Toggle menu' });
		expect(menuButton).toHaveAttribute('aria-haspopup', 'dialog');
		expect(menuButton).toHaveAttribute('aria-expanded', 'false');

		await userEvent.click(menuButton);
		await screen.findByRole('dialog', { name: 'Navigation menu' });

		// the open menu hides everything else from screen readers, its button
		// included, so it's found by its element
		expect(
			document.querySelector('button[aria-haspopup="dialog"]')
		).toHaveAttribute('aria-expanded', 'true');
	});

	it('closes when a link in it is followed, even to the current page', async () => {
		mockNarrowScreen();
		const menu = await openMenu();

		await userEvent.click(
			within(menu).getByRole('link', { name: en.NAVIGATION.TYPE })
		);

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});

	it('stays open when a language is picked in it, now in that language', async () => {
		mockNarrowScreen();
		const menu = await openMenu();

		// on the home page, this also moves to its French address (plan 4.6,
		// CK): the same page, so the menu stays
		await userEvent.click(
			within(menu).getByRole('button', { name: 'Language' })
		);
		await userEvent.click(
			within(menu).getByRole('button', { name: 'Français' })
		);

		expect(
			screen.getByRole('dialog', { name: fr.NAVIGATION.MENU_LABEL })
		).toBeInTheDocument();
	});

	it('closes from its close button and gives focus back to the menu button', async () => {
		mockNarrowScreen();
		const menu = await openMenu();

		await userEvent.click(within(menu).getByRole('button', { name: 'Close' }));

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		// focus comes back a moment after the menu has gone
		await waitFor(() =>
			expect(screen.getByRole('button', { name: 'Toggle menu' })).toHaveFocus()
		);
	});

	it('closes when the screen widens to md', async () => {
		const widenToMd = mockNarrowScreen();
		await openMenu();

		widenToMd();

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});
});
