import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ThemeToggle } from '@/components/common/theme/ThemeToggle';
import { APP_SETTING } from '@/constants/keys';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

afterEach(() => {
	localStorage.clear();
	document.documentElement.classList.remove('dark');
});

/** Renders the toggle (the test OS is light). */
function renderToggle() {
	renderWithProviders(<ThemeToggle />);
}

describe('ThemeToggle', () => {
	it('offers dark mode while the page is light', () => {
		renderToggle();

		const button = screen.getByRole('button');
		expect(button).toHaveAccessibleName(en.THEME.SWITCH_TO_DARK);
		// the tooltip says the same
		expect(button).toHaveAttribute('title', en.THEME.SWITCH_TO_DARK);
	});

	it('switches to dark, saves it, and then offers light', async () => {
		renderToggle();

		await userEvent.click(screen.getByRole('button'));

		expect(document.documentElement).toHaveClass('dark');
		// the style is saved alongside, unchanged
		expect(JSON.parse(localStorage.getItem(APP_SETTING)!)).toMatchObject({
			themeMode: 'dark',
			visualStyle: 'classic',
		});
		expect(screen.getByRole('button')).toHaveAccessibleName(
			en.THEME.SWITCH_TO_LIGHT
		);
	});

	// a sentence built from the standalone word kept its capital:
	// "Passer en mode Sombre" (plan 4.4, CC)
	it('names each theme with its own French sentence (CC)', async () => {
		await i18n.changeLanguage('fr');
		try {
			renderToggle();
			expect(screen.getByRole('button')).toHaveAccessibleName(
				fr.THEME.SWITCH_TO_DARK
			);

			await userEvent.click(screen.getByRole('button'));

			expect(screen.getByRole('button')).toHaveAccessibleName(
				fr.THEME.SWITCH_TO_LIGHT
			);
		} finally {
			await i18n.changeLanguage('en');
		}
	});
});
