import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { Footer } from '@/components/layout/footer/Footer';
import { PAGE_ROUTES } from '@/constants/routes';
import { PARENT_SITE, SITE_NAME, SOCIAL_PROFILES } from '@/constants/site';
import en from '@/i18n/en/common.json';

afterEach(() => {
	vi.useRealTimers();
});

/**
 * Renders the footer.
 *
 * @returns The footer landmark.
 */
function renderFooter() {
	renderWithProviders(<Footer />);
	return screen.getByRole('contentinfo');
}

describe('Footer', () => {
	it("shows the app's name, its tagline and the social links", () => {
		const footer = renderFooter();

		expect(within(footer).getByText(SITE_NAME)).toBeVisible();
		// the tagline is each app's own: read it, with the name filled in
		const tagline = en.FOOTER.BRAND_TAGLINE.replace(
			'{{parentSite}}',
			PARENT_SITE.name
		);
		expect(within(footer).getByText(tagline)).toBeVisible();
		SOCIAL_PROFILES.forEach(({ label }) => {
			expect(within(footer).getByRole('link', { name: label })).toBeVisible();
		});
	});

	it('dates the copyright from the clock and links its name to the parent site', () => {
		// only Date is faked: nothing here waits on a timer
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2031, 5, 15));
		const footer = renderFooter();

		const parentLink = within(footer).getByRole('link', {
			name: PARENT_SITE.name,
		});
		expect(parentLink).toHaveAttribute('href', PARENT_SITE.url);
		expect(parentLink.parentElement).toHaveTextContent(
			`${PARENT_SITE.name} © 2031`
		);
	});

	it('links to the privacy page', () => {
		const footer = renderFooter();

		expect(
			within(footer).getByRole('link', { name: 'Privacy' })
		).toHaveAttribute('href', PAGE_ROUTES.PRIVACY);
	});

	it('offers the visual style, the one place a signed-out desktop visitor can pick it (owner, plan 3.4)', () => {
		const footer = renderFooter();

		expect(
			within(footer).getByRole('group', { name: en.THEME.STYLE })
		).toBeInTheDocument();
	});

	it("adds no navigation landmark (the menu's section links are the only unnamed one)", () => {
		const footer = renderFooter();

		expect(within(footer).queryByRole('navigation')).not.toBeInTheDocument();
	});
});
