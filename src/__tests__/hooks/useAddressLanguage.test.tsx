import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAddressLanguage } from '@/hooks/useAddressLanguage';
import i18n from '@/i18n/config';
import { localePath } from '@/i18n/languageAddress';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/** Calls the hook, as the app's layout does, beside links that move. */
function Layout() {
	useAddressLanguage();
	return (
		<>
			<Link to={localePath(PAGE_ROUTES.HOME, 'fr')}>French home</Link>
			<Link to={PAGE_ROUTES.HOME}>English home</Link>
			<Link to={PAGE_ROUTES.LOGIN}>Login</Link>
		</>
	);
}

describe('useAddressLanguage', () => {
	it("puts the page in the address's language when it opens", () => {
		renderWithProviders(<Layout />, {
			route: localePath(PAGE_ROUTES.HOME, 'fr'),
		});

		expect(i18n.resolvedLanguage).toBe('fr');
		expect(document.documentElement.lang).toBe('fr');
	});

	it('follows the address when it moves to another language', async () => {
		renderWithProviders(<Layout />);

		await userEvent.click(screen.getByRole('link', { name: 'French home' }));
		expect(i18n.resolvedLanguage).toBe('fr');

		await userEvent.click(screen.getByRole('link', { name: 'English home' }));
		expect(i18n.resolvedLanguage).toBe('en');
	});

	it('leaves the language alone on a page with one address', async () => {
		renderWithProviders(<Layout />, {
			route: localePath(PAGE_ROUTES.HOME, 'fr'),
		});

		await userEvent.click(screen.getByRole('link', { name: 'Login' }));

		// the language the visitor was reading in
		expect(i18n.resolvedLanguage).toBe('fr');
	});
});
