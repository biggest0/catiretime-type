import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { StyleSelector } from '@/components/common/theme/StyleSelector';
import { APP_SETTING } from '@/constants/keys';
import en from '@/i18n/en/common.json';

afterEach(() => {
	localStorage.clear();
	document.documentElement.classList.remove('dark');
	document.documentElement.removeAttribute('data-style');
});

/**
 * Finds one of the two buttons.
 *
 * @param name - Its label: `en.THEME.CLASSIC` or `en.THEME.MODERN`.
 * @returns The button.
 */
const styleButton = (name: string) => screen.getByRole('button', { name });

describe('StyleSelector', () => {
	it('offers Classic and Modern under one label, Classic chosen on a first visit', () => {
		renderWithProviders(<StyleSelector />);

		expect(
			screen.getByRole('group', { name: en.THEME.STYLE })
		).toBeInTheDocument();
		expect(styleButton(en.THEME.CLASSIC)).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(styleButton(en.THEME.MODERN)).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('shows the saved style as chosen', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ themeMode: 'system', visualStyle: 'modern' })
		);
		renderWithProviders(<StyleSelector />);

		expect(styleButton(en.THEME.MODERN)).toHaveAttribute(
			'aria-pressed',
			'true'
		);
	});

	it('switches to Modern, saves it with the theme kept, and shows it', async () => {
		localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode: 'dark' }));
		renderWithProviders(<StyleSelector />);

		await userEvent.click(styleButton(en.THEME.MODERN));

		expect(JSON.parse(localStorage.getItem(APP_SETTING)!)).toMatchObject({
			themeMode: 'dark',
			visualStyle: 'modern',
		});
		expect(document.documentElement).toHaveAttribute('data-style', 'modern');
		expect(styleButton(en.THEME.MODERN)).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(styleButton(en.THEME.CLASSIC)).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('marks the chosen style by more than its background', () => {
		renderWithProviders(<StyleSelector />);

		// current-item: underlined (Classic) or bold (Modern), as the
		// current language is; e2e/styles.spec.ts checks it in the browser
		expect(styleButton(en.THEME.CLASSIC)).toHaveClass('current-item');
		expect(styleButton(en.THEME.MODERN)).not.toHaveClass('current-item');
	});
});
