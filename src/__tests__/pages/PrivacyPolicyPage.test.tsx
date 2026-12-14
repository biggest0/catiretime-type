import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { CONTACT_EMAIL, PARENT_SITE, SITE_NAME } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import PrivacyPolicyPage from '@/pages/PrivacyPolicyPage';

/** Renders the page at its address. */
function renderPage() {
	renderWithProviders(<PrivacyPolicyPage />, { route: PAGE_ROUTES.PRIVACY });
}

/**
 * The section titles in a translation file's privacy group, in file order.
 *
 * @param strings - One language's `PAGES.PRIVACY` group.
 * @returns Every `…_TITLE` value except the page's own `TITLE`.
 */
function sectionTitles(strings: Record<string, string>): string[] {
	return Object.entries(strings)
		.filter(([key]) => key.endsWith('_TITLE'))
		.map(([, value]) => value);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
});

describe('PrivacyPolicyPage', () => {
	it('has one h1, the page title, and an h2 for every section, in order', () => {
		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: en.PAGES.PRIVACY.TITLE })
		).toBeInTheDocument();
		const sections = screen
			.getAllByRole('heading', { level: 2 })
			.map((heading) => heading.textContent);
		expect(sections).toEqual(sectionTitles(en.PAGES.PRIVACY));
	});

	it("fills in the app's and Çatire Time's names, leaving no placeholder", () => {
		renderPage();

		const text = document.body.textContent ?? '';
		expect(text).toContain(SITE_NAME);
		expect(text).toContain(PARENT_SITE.name);
		expect(text).not.toContain('{{');
	});

	it('lists what an account keeps as a bulleted list', () => {
		renderPage();

		const items = screen
			.getAllByRole('listitem')
			.map((item) => item.textContent);
		expect(items).toEqual([
			en.PAGES.PRIVACY.COLLECT_EMAIL,
			en.PAGES.PRIVACY.COLLECT_PASSWORD,
			en.PAGES.PRIVACY.COLLECT_DATES,
		]);
	});

	// the one sentence each app writes about its own data, under a key that
	// names no app, so an app built from the shell changes text, not code
	it("says what the app keeps of its own, after the account's data", () => {
		renderPage();

		const appData = screen.getByText(en.PAGES.PRIVACY.COLLECT_APP_DATA);
		const purpose = screen.getByText(en.PAGES.PRIVACY.COLLECT_PURPOSE);
		expect(
			purpose.compareDocumentPosition(appData) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('links to the contact address, as an email link', () => {
		renderPage();

		expect(screen.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute(
			'href',
			`mailto:${CONTACT_EMAIL}`
		);
	});

	it('sets the page title', async () => {
		renderPage();

		// PageMeta writes it in an effect
		await screen.findByRole('heading', { level: 1 });
		expect(document.title).toBe(`${en.SEO.PRIVACY.TITLE} | ${SITE_NAME}`);
	});

	it('reads in French, every section included', async () => {
		await i18n.changeLanguage('fr');
		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: fr.PAGES.PRIVACY.TITLE })
		).toBeInTheDocument();
		expect(
			screen
				.getAllByRole('heading', { level: 2 })
				.map((heading) => heading.textContent)
		).toEqual(sectionTitles(fr.PAGES.PRIVACY));
		expect(document.body.textContent).not.toContain('{{');
	});
});
