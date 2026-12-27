import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { LanguageSuggestion } from '@/components/layout/navigation/LanguageSuggestion';
import { PAGE_ROUTES } from '@/constants/routes';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { localePath } from '@/i18n/languageAddress';
import type { Language } from '@/i18n/types';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

// A visitor whose language isn't the page's sees one line linking to their
// language's version, in their language; never a redirect (owner, plan 4.6
// CK (a))

const FRENCH_HOME = localePath(PAGE_ROUTES.HOME, 'fr');

/** A text the typing page picked and writes into its own address (11g). */
const PICKED = '?kind=practice&id=7';

/**
 * Buttons that change the address the ways a page does: rewriting its own
 * entry (the typing page writing the text it picked), a new entry carrying
 * the same flag (a filter), or a rewrite the page didn't mark (a redirect).
 *
 * @returns The three buttons.
 */
function AddressChanges() {
	const navigate = useNavigate();
	return (
		<>
			<button
				type="button"
				onClick={() =>
					navigate(
						{ search: PICKED },
						{ replace: true, state: IN_PAGE_NAVIGATION }
					)
				}
			>
				Write the picked text
			</button>
			<button
				type="button"
				onClick={() =>
					navigate({ search: PICKED }, { state: IN_PAGE_NAVIGATION })
				}
			>
				Filter
			</button>
			<button
				type="button"
				onClick={() => navigate({ search: PICKED }, { replace: true })}
			>
				Redirect
			</button>
		</>
	);
}

/**
 * Renders the line as the layout does, above pages that link elsewhere.
 *
 * @param route - The address the visitor arrives at.
 * @param visitorLanguage - The visitor's own language as they arrived.
 */
function renderAt(route: string, visitorLanguage: Language) {
	renderWithProviders(
		<>
			<LanguageSuggestion visitorLanguage={visitorLanguage} />
			<Routes>
				<Route
					path="*"
					element={
						<>
							<Link to={PAGE_ROUTES.LOGIN}>To the login page</Link>
							<Link to={PAGE_ROUTES.HOME}>To the English home page</Link>
							<AddressChanges />
						</>
					}
				/>
			</Routes>
		</>,
		{ route }
	);
}

describe('LanguageSuggestion', () => {
	it('offers a French visitor on the English home page the French one, in French', () => {
		renderAt(PAGE_ROUTES.HOME, 'fr');

		const link = screen.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE });
		expect(link).toHaveAttribute('href', FRENCH_HOME);
		// screen readers say it in French (WCAG 3.1.2)
		expect(link.closest('[lang]')).toHaveAttribute('lang', 'fr');
	});

	it("keeps the address's query and place, so the same text opens in French (plan 11d)", () => {
		// a link to an article on the typing page, shared with a French visitor
		const query = '?kind=article&id=0ca44d28-1e3a-494d-bfbb-23948b6d4e96';
		renderAt(`${PAGE_ROUTES.HOME}${query}#results`, 'fr');

		expect(
			screen.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toHaveAttribute('href', `${FRENCH_HOME}${query}#results`);
	});

	it('offers an English visitor on the French home page the English one', () => {
		renderAt(FRENCH_HOME, 'en');

		expect(
			screen.getByRole('link', { name: en.COMMON.ALSO_IN_LANGUAGE })
		).toHaveAttribute('href', PAGE_ROUTES.HOME);
	});

	it.each([
		['on the version in their language', PAGE_ROUTES.HOME, 'en'],
		['on a page with one address', PAGE_ROUTES.LOGIN, 'fr'],
	] as const)('offers nothing %s', (_label, route, visitorLanguage) => {
		renderAt(route, visitorLanguage);

		expect(screen.queryByRole('link', { name: /also|aussi/i })).toBeNull();
	});

	it('goes once the visitor follows it', async () => {
		renderAt(PAGE_ROUTES.HOME, 'fr');

		await userEvent.click(
			screen.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		);

		expect(
			screen.queryByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toBeNull();
	});

	it('belongs to the page the visitor arrived on only', async () => {
		// arrived on a page with one address, then went to the English home
		renderAt(PAGE_ROUTES.LOGIN, 'fr');

		await userEvent.click(
			screen.getByRole('link', { name: 'To the English home page' })
		);

		expect(
			screen.queryByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toBeNull();
	});

	it('stays when the page writes its own address, with the new query (plan 11g)', async () => {
		renderAt(PAGE_ROUTES.HOME, 'fr');

		await userEvent.click(
			screen.getByRole('button', { name: 'Write the picked text' })
		);

		// the same entry, rewritten by the page: still where they arrived
		expect(
			screen.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toHaveAttribute('href', `${FRENCH_HOME}${PICKED}`);
	});

	it('goes on a new entry, even one the page moves focus for itself', async () => {
		renderAt(PAGE_ROUTES.HOME, 'fr');

		await userEvent.click(screen.getByRole('button', { name: 'Filter' }));

		expect(
			screen.queryByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toBeNull();
	});

	it("goes after a rewrite the page didn't mark as its own (a redirect)", async () => {
		renderAt(PAGE_ROUTES.HOME, 'fr');

		await userEvent.click(screen.getByRole('button', { name: 'Redirect' }));

		expect(
			screen.queryByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toBeNull();
	});
});
