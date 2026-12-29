import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderApp } from '@/__tests__/helpers/renderApp';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { RouteFocus } from '@/components/layout/navigation/RouteFocus';
import { PAGE_ROUTES } from '@/constants/routes';
import { useLanguageSwitch } from '@/hooks/useLanguageSwitch';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import { localePath } from '@/i18n/languageAddress';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

/** The language menu's switch to French, as a plain button. */
function SwitchToFrench() {
	const switchLanguage = useLanguageSwitch();
	return (
		<button type="button" onClick={() => switchLanguage('fr')}>
			Français
		</button>
	);
}

/**
 * Renders a small app shaped like the real one: a link outside the content
 * (as the header's and footer's are), then `<main>` with two pages.
 */
function renderPages() {
	renderWithProviders(
		<>
			<Link to="/account">To the account page</Link>
			<Link to="/loading">To a page still loading</Link>
			{/* a filter whose page moves focus itself (plan 11f) */}
			<Link to="/?category=world" state={IN_PAGE_NAVIGATION}>
				A filter on this page
			</Link>
			<SwitchToFrench />
			<main id={MAIN_CONTENT_ID}>
				<RouteFocus />
				<Routes>
					<Route path="/" element={<h1>Home</h1>} />
					<Route
						path={localePath(PAGE_ROUTES.HOME, 'fr')}
						element={<h1>Accueil</h1>}
					/>
					<Route path="/account" element={<h1>Account</h1>} />
					{/* a page that has no heading on screen yet */}
					<Route path="/loading" element={<p>Loading…</p>} />
				</Routes>
			</main>
		</>
	);
}

describe('RouteFocus', () => {
	afterEach(async () => {
		await i18n.changeLanguage('en');
		// after the language reset, which saves 'en' again
		localStorage.clear();
	});

	it('leaves focus alone on the first load', () => {
		renderPages();

		expect(document.body).toHaveFocus();
	});

	it("moves focus to the new page's heading after a link is followed", async () => {
		renderPages();

		await userEvent.click(
			screen.getByRole('link', { name: 'To the account page' })
		);

		expect(screen.getByRole('heading', { name: 'Account' })).toHaveFocus();
	});

	it("leaves focus on the language menu when it moves the page to another language's address", async () => {
		renderPages();
		const button = screen.getByRole('button', { name: 'Français' });
		button.focus();

		await userEvent.click(button);

		// the same page in French: the visitor stays where they were
		expect(screen.getByRole('heading', { name: 'Accueil' })).not.toHaveFocus();
		expect(button).toHaveFocus();
	});

	it('leaves focus alone for a link the page handles itself (plan 11f)', async () => {
		renderPages();
		const link = screen.getByRole('link', { name: 'A filter on this page' });
		link.focus();

		await userEvent.click(link);

		expect(screen.getByRole('heading', { name: 'Home' })).not.toHaveFocus();
		expect(link).toHaveFocus();
	});

	it('moves focus to the content area when the new page has no heading yet', async () => {
		renderPages();

		await userEvent.click(
			screen.getByRole('link', { name: 'To a page still loading' })
		);

		expect(screen.getByRole('main')).toHaveFocus();
	});
});

describe('RouteFocus in the app', () => {
	beforeEach(() => {
		// jsdom doesn't scroll; ScrollToTop calls this after each navigation
		vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
		renderApp('/');
	});

	afterEach(() => {
		window.history.pushState({}, '', '/');
		vi.restoreAllMocks();
	});

	it("puts focus on the new page's heading after a link is followed", async () => {
		// the footer's link: before, focus stayed on it, far down the page
		await userEvent.click(screen.getByRole('link', { name: 'Privacy' }));

		const heading = await screen.findByRole('heading', {
			level: 1,
			name: en.PAGES.PRIVACY.TITLE,
		});
		// focus moves a moment after the heading is on the page
		await waitFor(() => expect(heading).toHaveFocus());
	});

	it("leaves focus on the new page's heading after a link in the menu", async () => {
		// the brand row's two versions, each with its menu button, are both on
		// the page: jsdom draws no CSS
		await userEvent.click(
			screen.getAllByRole('button', { name: en.NAVIGATION.MENU })[0]
		);
		const menu = await screen.findByRole('dialog', {
			name: en.NAVIGATION.MENU_LABEL,
		});

		await userEvent.click(within(menu).getByRole('link', { name: 'Log In' }));

		const heading = await screen.findByRole('heading', {
			level: 1,
			name: 'Log in',
		});
		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		// not back on the menu's button, where the closing menu would put it
		await waitFor(() => expect(heading).toHaveFocus());
	});
});
