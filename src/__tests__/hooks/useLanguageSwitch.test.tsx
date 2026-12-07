import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
	NavigationType,
	useLocation,
	useNavigationType,
} from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { isLanguageSwitch, useLanguageSwitch } from '@/hooks/useLanguageSwitch';
import i18n from '@/i18n/config';
import { localePath } from '@/i18n/languageAddress';
import type { Language } from '@/i18n/types';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/**
 * A button that switches to a language, and the address it leaves: the path,
 * and whether the router saw the language menu's switch.
 *
 * @param props.language - The language the button switches to.
 */
function Switch({ language }: { language: Language }) {
	const switchLanguage = useLanguageSwitch();
	const location = useLocation();
	const navigationType = useNavigationType();

	return (
		<>
			<button type="button" onClick={() => switchLanguage(language)}>
				Switch
			</button>
			<p data-testid="address">{location.pathname}</p>
			<p data-testid="switch">
				{String(isLanguageSwitch(location.state, navigationType))}
			</p>
		</>
	);
}

describe('useLanguageSwitch', () => {
	it("moves a page with an address per language to the language's address", async () => {
		renderWithProviders(<Switch language="fr" />);

		await userEvent.click(screen.getByRole('button', { name: 'Switch' }));

		expect(i18n.resolvedLanguage).toBe('fr');
		expect(screen.getByTestId('address')).toHaveTextContent(
			localePath(PAGE_ROUTES.HOME, 'fr')
		);
		// in place of the old address, marked as the language menu's
		expect(screen.getByTestId('switch')).toHaveTextContent('true');
	});

	it("moves back to the default language at the page's own path", async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<Switch language="en" />, {
			route: localePath(PAGE_ROUTES.HOME, 'fr'),
		});

		await userEvent.click(screen.getByRole('button', { name: 'Switch' }));

		expect(i18n.resolvedLanguage).toBe('en');
		expect(screen.getByTestId('address')).toHaveTextContent(PAGE_ROUTES.HOME);
	});

	it('only translates a page with one address, which stays where it is', async () => {
		renderWithProviders(<Switch language="fr" />, {
			route: PAGE_ROUTES.LOGIN,
		});

		await userEvent.click(screen.getByRole('button', { name: 'Switch' }));

		expect(i18n.resolvedLanguage).toBe('fr');
		expect(screen.getByTestId('address')).toHaveTextContent(PAGE_ROUTES.LOGIN);
		expect(screen.getByTestId('switch')).toHaveTextContent('false');
	});
});

describe('isLanguageSwitch', () => {
	it.each([
		[
			'Back or Forward to an entry the menu left',
			{ languageSwitch: true },
			NavigationType.Pop,
		],
		['a link', { languageSwitch: true }, NavigationType.Push],
		['a redirect', null, NavigationType.Replace],
		[
			'a redirect with other state',
			{ from: '/account' },
			NavigationType.Replace,
		],
	])('is false for %s', (_label, state, navigationType) => {
		expect(isLanguageSwitch(state, navigationType)).toBe(false);
	});
});
