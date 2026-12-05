import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { ThemeSelector } from '@/components/common/theme/ThemeSelector';
import { APP_SETTING } from '@/constants/keys';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

afterEach(() => {
	localStorage.clear();
	document.documentElement.classList.remove('dark');
});

/** The three themes, as their keys spell them (`THEME.SWITCH_TO_DARK`). */
type Theme = 'LIGHT' | 'DARK' | 'SYSTEM';

/** Renders the selector (the test OS is light). */
function renderSelector() {
	renderWithProviders(<ThemeSelector />);
}

/**
 * Finds one of the three buttons by its name in English.
 *
 * @param theme - Which one: `LIGHT`, `DARK` or `SYSTEM`.
 * @returns The button.
 */
function themeButton(theme: Theme) {
	return screen.getByRole('button', { name: en.THEME[`SWITCH_TO_${theme}`] });
}

/** @returns The theme saved in `localStorage`, if any. */
function savedTheme() {
	return JSON.parse(localStorage.getItem(APP_SETTING) ?? '{}').themeMode;
}

describe('ThemeSelector', () => {
	it('shows System as the choice on a first visit', () => {
		renderSelector();

		expect(themeButton('SYSTEM')).toHaveAttribute('aria-pressed', 'true');
		expect(themeButton('LIGHT')).toHaveAttribute('aria-pressed', 'false');
		expect(themeButton('DARK')).toHaveAttribute('aria-pressed', 'false');
	});

	it('chooses dark and saves it', async () => {
		renderSelector();

		await userEvent.click(themeButton('DARK'));

		expect(themeButton('DARK')).toHaveAttribute('aria-pressed', 'true');
		expect(themeButton('SYSTEM')).toHaveAttribute('aria-pressed', 'false');
		expect(savedTheme()).toBe('dark');
		expect(document.documentElement).toHaveClass('dark');
	});

	it('goes back to following the device with System', async () => {
		localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode: 'dark' }));
		renderSelector();

		await userEvent.click(themeButton('SYSTEM'));

		expect(savedTheme()).toBe('system');
		// the test OS is light
		expect(document.documentElement).not.toHaveClass('dark');
	});

	// a sentence built from the standalone word kept its capital:
	// "Passer en mode Sombre" (plan 4.4, CC)
	it('names each theme with its own French sentence (CC)', async () => {
		await i18n.changeLanguage('fr');
		try {
			renderSelector();

			for (const name of [
				fr.THEME.SWITCH_TO_LIGHT,
				fr.THEME.SWITCH_TO_DARK,
				fr.THEME.SWITCH_TO_SYSTEM,
			]) {
				expect(screen.getByRole('button', { name })).toBeInTheDocument();
			}
		} finally {
			await i18n.changeLanguage('en');
		}
	});
});
