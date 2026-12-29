import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { Header } from '@/components/layout/header/Header';
import en from '@/i18n/en/common.json';

describe('Header', () => {
	it("is the page's banner, with no navigation landmark of its own: the sections are in the menu (0.7.1)", () => {
		renderWithProviders(<Header />);

		const banner = screen.getByRole('banner');
		// two unnamed navigation areas couldn't be told apart (backport K36):
		// the menu's section links are the one
		expect(within(banner).queryByRole('navigation')).not.toBeInTheDocument();
		expect(
			within(banner).queryByRole('link', { name: en.NAVIGATION.BROWSE })
		).not.toBeInTheDocument();
		expect(
			within(banner).getAllByRole('button', { name: en.NAVIGATION.MENU })
		).toHaveLength(2);
	});
});
