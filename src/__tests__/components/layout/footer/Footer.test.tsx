import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { Footer } from '@/components/layout/footer/Footer';
import { PAGE_ROUTES } from '@/constants/routes';
import { PARENT_SITE, SOCIAL_PROFILES } from '@/constants/site';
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
	it('says only the copyright and Privacy, no app name, tagline or style (owner, 12.5j-3: 2a)', () => {
		// only Date is faked: nothing here waits on a timer
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2031, 5, 15));
		const footer = renderFooter();

		// the social links are icons, named for screen readers: no text
		expect(footer.textContent).toBe(
			`${PARENT_SITE.name} © 2031${en.FOOTER.PRIVACY}`
		);
		expect(
			within(footer).queryByRole('group', { name: en.THEME.STYLE })
		).not.toBeInTheDocument();
	});

	it('puts the social links after the copyright and Privacy, as the row draws them (owner, 12.5j-3: 3)', () => {
		const footer = renderFooter();

		const privacy = within(footer).getByRole('link', {
			name: en.FOOTER.PRIVACY,
		});
		SOCIAL_PROFILES.forEach(({ label }) => {
			const link = within(footer).getByRole('link', { name: label });
			expect(link).toBeVisible();
			expect(
				privacy.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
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
			within(footer).getByRole('link', { name: en.FOOTER.PRIVACY })
		).toHaveAttribute('href', PAGE_ROUTES.PRIVACY);
	});

	it("adds no navigation landmark (the menu's section links are the only unnamed one)", () => {
		const footer = renderFooter();

		expect(within(footer).queryByRole('navigation')).not.toBeInTheDocument();
	});
});
