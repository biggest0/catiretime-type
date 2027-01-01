import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSession } from '@/__tests__/helpers/fakeSession';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { NavBar } from '@/components/layout/navBar/NavBar';
import { APP_VERSION } from '@/config/config';
import { PAGE_ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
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

/** Tailwind's `md` breakpoint, where the brand row's two versions swap. */
const MD_UP = '(min-width: 48rem)';

type MediaListener = (event: { matches: boolean }) => void;

/**
 * Replaces `matchMedia` with a screen of one width, which a test can
 * change, as a turned tablet does. Every other query (the OS theme) reports no
 * match.
 *
 * @param wide - Whether the screen starts at `md` or wider.
 * @returns A function that sets the width again: `true` for `md` and up.
 */
function mockScreen(wide: boolean): (wide: boolean) => void {
	const mdListeners = new Set<MediaListener>();
	let isMdUp = wide;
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
	// as the browser does when a tablet turns sideways: tell the listeners
	return (nowWide) => {
		isMdUp = nowWide;
		mdListeners.forEach((listener) => listener({ matches: nowWide }));
	};
}

/**
 * The two menu buttons, both on the page: CSS shows one version of the row
 * at a time (the desktop's from `md`, the phone's below), and jsdom draws
 * no CSS.
 *
 * @returns The desktop row's button, then the phone row's.
 */
function menuButtons() {
	const [wide, phone] = screen.getAllByRole('button', {
		name: en.NAVIGATION.MENU,
	});
	return { wide, phone };
}

/**
 * Whether one element comes before another in the page.
 *
 * @param first - The element that should come first.
 * @param second - The one that should follow.
 * @returns True when `first` is before `second`.
 */
const isBefore = (first: Element, second: Element) =>
	Boolean(
		first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING
	);

/**
 * Renders the top row on the home page and opens the menu.
 *
 * @param from - Which button opens it: the phone row's or the desktop
 *   row's (`md` and up).
 * @returns The menu dialog.
 */
async function openMenu(from: 'phone' | 'wide' = 'phone') {
	renderWithProviders(<NavBar />);
	await userEvent.click(menuButtons()[from]);
	return screen.findByRole('dialog', { name: en.NAVIGATION.MENU_LABEL });
}

describe('NavBar', () => {
	it('starts each version of the brand row with the menu button, where the house icon was, the lines alone at every width (owner, 0.7.1)', () => {
		renderWithProviders(<NavBar />);

		const { wide, phone } = menuButtons();
		const [wideWordmark, phoneWordmark] = screen.getAllByRole('link', {
			name: SITE_NAME,
		});
		expect(isBefore(wide, wideWordmark)).toBe(true);
		expect(isBefore(phone, phoneWordmark)).toBe(true);
		// the name is the button's own text, hidden from the eye in both:
		// the three lines say it (owner: "users know enough what the icon
		// means")
		expect(within(phone).getByText(en.NAVIGATION.MENU)).toHaveClass('sr-only');
		expect(within(wide).getByText(en.NAVIGATION.MENU)).toHaveClass('sr-only');
		expect(phone).not.toHaveAttribute('aria-label');
		expect(wide).not.toHaveAttribute('aria-label');
	});

	it("ends the phone's row with the account icon, the menu button's old place (owner, 0.7.1)", () => {
		renderWithProviders(<NavBar />);

		const [, phoneWordmark] = screen.getAllByRole('link', { name: SITE_NAME });
		// the desktop row's icon, then the phone row's
		const accountLinks = screen.getAllByRole('link', { name: 'Log In' });
		expect(accountLinks).toHaveLength(2);
		expect(isBefore(phoneWordmark, accountLinks[1])).toBe(true);
		expect(
			screen.queryByRole('link', { name: 'Home' })
		).not.toBeInTheDocument();
	});
});

describe('NavBar menu', () => {
	it('opens a named menu with the sections in a navigation landmark, the account link and the version', async () => {
		mockScreen(false);
		const menu = await openMenu();

		const sections = within(menu).getByRole('navigation');
		// the home page is the current one
		expect(
			within(sections).getByRole('link', { name: en.NAVIGATION.TYPE })
		).toHaveAttribute('aria-current', 'page');
		expect(
			within(sections).getByRole('link', { name: en.NAVIGATION.BROWSE })
		).not.toHaveAttribute('aria-current');
		// Stats is for signed-in visitors only (plan 7.2e)
		expect(
			within(sections).queryByRole('link', { name: en.NAVIGATION.STATS })
		).not.toBeInTheDocument();
		// the account link isn't a section
		expect(
			within(sections).queryByRole('link', { name: 'Log In' })
		).not.toBeInTheDocument();
		expect(within(menu).getByRole('link', { name: 'Log In' })).toBeVisible();
		expect(within(menu).getByText(APP_VERSION)).toBeInTheDocument();
	});

	it('starts the menu with its close button, where the menu button was, the theme toggle at the other end (owner, 12.5j-1: 1a)', async () => {
		mockScreen(false);
		const menu = await openMenu();

		// the panel comes in from the left, under the menu button, so the
		// close button takes that place: one spot opens and closes it
		const close = within(menu).getByRole('button', {
			name: en.COMMON.CLOSE,
		});
		const theme = within(menu).getByRole('button', {
			name: en.THEME.SWITCH_TO_DARK,
		});
		expect(isBefore(close, theme)).toBe(true);
		// the menu's first control, in the keyboard's order too
		expect(within(menu).getAllByRole('button')[0]).toBe(close);
	});

	it("opens the same menu from the desktop row's button", async () => {
		mockScreen(true);
		const menu = await openMenu('wide');

		expect(
			within(menu).getByRole('link', { name: en.NAVIGATION.TYPE })
		).toBeInTheDocument();
	});

	it('adds Stats to the sections once signed in (plan 7.2e)', async () => {
		mockScreen(false);
		session.signIn();
		const menu = await openMenu();

		expect(
			within(menu).getByRole('link', { name: en.NAVIGATION.STATS })
		).toHaveAttribute('href', PAGE_ROUTES.STATS);
		expect(within(menu).getByRole('link', { name: 'Account' })).toBeVisible();
	});

	it("links to the sections in the visitor's language (plan 4.6, CK)", async () => {
		mockScreen(false);
		await i18n.changeLanguage('fr');
		renderWithProviders(<NavBar />, {
			route: localePath(PAGE_ROUTES.HOME, 'fr'),
		});

		const [phone] = screen.getAllByRole('button', {
			name: fr.NAVIGATION.MENU,
		});
		await userEvent.click(phone);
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

	it('tells screen readers that both buttons open a dialog, and when', async () => {
		mockScreen(false);
		renderWithProviders(<NavBar />);
		for (const button of Object.values(menuButtons())) {
			expect(button).toHaveAttribute('aria-haspopup', 'dialog');
			expect(button).toHaveAttribute('aria-expanded', 'false');
		}

		await userEvent.click(menuButtons().phone);
		await screen.findByRole('dialog', { name: en.NAVIGATION.MENU_LABEL });

		// the open menu hides everything else from screen readers, the
		// buttons included, so they're found by their element
		const buttons = document.querySelectorAll('button[aria-haspopup="dialog"]');
		expect(buttons).toHaveLength(2);
		for (const button of buttons) {
			expect(button).toHaveAttribute('aria-expanded', 'true');
		}
	});

	it('closes when a link in it is followed, even to the current page', async () => {
		mockScreen(false);
		const menu = await openMenu();

		await userEvent.click(
			within(menu).getByRole('link', { name: en.NAVIGATION.TYPE })
		);

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});

	it('stays open when a language is picked in it, now in that language', async () => {
		mockScreen(false);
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

	it("closes from its close button and gives focus back to the phone row's button on a phone", async () => {
		mockScreen(false);
		const menu = await openMenu();

		await userEvent.click(within(menu).getByRole('button', { name: 'Close' }));

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		// focus comes back a moment after the menu has gone
		await waitFor(() => expect(menuButtons().phone).toHaveFocus());
	});

	it("gives focus back to the desktop row's button from md", async () => {
		mockScreen(true);
		const menu = await openMenu('wide');

		await userEvent.click(within(menu).getByRole('button', { name: 'Close' }));

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		await waitFor(() => expect(menuButtons().wide).toHaveFocus());
	});

	it('stays open when the screen widens to md, its button there too (K39 no longer applies), and gives focus to the one shown', async () => {
		const resize = mockScreen(false);
		const menu = await openMenu();

		resize(true);
		// a moment for the menu to close, as it did before 0.7.1
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(
			screen.getByRole('dialog', { name: en.NAVIGATION.MENU_LABEL })
		).toBeInTheDocument();

		await userEvent.click(within(menu).getByRole('button', { name: 'Close' }));
		await waitFor(() => expect(menuButtons().wide).toHaveFocus());
	});
});
