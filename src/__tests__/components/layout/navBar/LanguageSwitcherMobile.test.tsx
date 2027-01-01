import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

// the real i18n instance: the row reads and changes its language
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { StyleSelector } from '@/components/common/theme/StyleSelector';
import { LanguageSwitcherMobile } from '@/components/layout/navBar/LanguageSwitcherMobile';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { LANGUAGES } from '@/i18n/languages';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('LanguageSwitcherMobile (12.8; owner: "lets just display language options like style options does")', () => {
	it('shows every language under one label, each in its own language, the current one pressed', () => {
		renderWithProviders(<LanguageSwitcherMobile />);

		// nothing to unfold: every language a button, in the keyboard's order
		const group = screen.getByRole('group', { name: en.COMMON.LANGUAGE });
		LANGUAGES.forEach(({ code, name }) => {
			const button = within(group).getByRole('button', { name });
			expect(button).toHaveAttribute('lang', code);
			expect(button.closest('[inert]')).toBeNull();
		});
		expect(
			within(group).getByRole('button', { name: 'English' })
		).toHaveAttribute('aria-pressed', 'true');
		expect(
			within(group).getByRole('button', { name: 'Français' })
		).toHaveAttribute('aria-pressed', 'false');
	});

	it('switches the language, the button chosen keeping focus (F8: it fell to the page)', async () => {
		renderWithProviders(<LanguageSwitcherMobile />);
		const french = screen.getByRole('button', { name: 'Français' });

		await userEvent.click(french);

		expect(i18n.resolvedLanguage).toBe('fr');
		expect(document.documentElement.lang).toBe('fr');
		expect(
			screen.getByRole('group', { name: fr.COMMON.LANGUAGE })
		).toBeInTheDocument();
		expect(french).toHaveAttribute('aria-pressed', 'true');
		// a folded list was inert, and an inert button can't keep focus
		expect(french.closest('[inert]')).toBeNull();
		expect(french).toHaveFocus();
	});

	it('looks like the style row: the same classes, chosen and not', () => {
		renderWithProviders(
			<>
				<LanguageSwitcherMobile />
				<StyleSelector />
			</>
		);
		const pressed = (group: HTMLElement) =>
			within(group).getByRole('button', { pressed: true });
		const other = (group: HTMLElement) =>
			within(group).getByRole('button', { pressed: false });
		const language = screen.getByRole('group', { name: en.COMMON.LANGUAGE });
		const style = screen.getByRole('group', { name: en.THEME.STYLE });

		expect(pressed(language).className).toBe(pressed(style).className);
		expect(other(language).className).toBe(other(style).className);
		expect(language.className).toBe(style.className);
	});
});
