import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

/**
 * Renders the settings' gear and gives it.
 *
 * @returns The gear button.
 */
function renderSettings() {
	renderWithProviders(<TypingSettingsDialog />);
	return screen.getByRole('button', { name: en.TYPING.SETTINGS });
}

/**
 * The keys shown in the open dialog, in order.
 *
 * @returns Each key's text.
 */
function keysShown() {
	return [...screen.getByRole('dialog').querySelectorAll('kbd')].map(
		(key) => key.textContent
	);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('TypingSettingsDialog', () => {
	it('is a gear named for screen readers, the name also its tooltip', () => {
		const gear = renderSettings();

		// its own label: a title alone also names it, but not every screen
		// reader reads a title as the name
		expect(gear).toHaveAttribute('aria-label', en.TYPING.SETTINGS);
		expect(gear).toHaveAttribute('title', en.TYPING.SETTINGS);
		// the name says it: the icon is hidden
		expect(gear.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	it('opens the settings, named by their title, with the keyboard shortcuts', async () => {
		await userEvent.click(renderSettings());

		const dialog = screen.getByRole('dialog', { name: en.TYPING.SETTINGS });
		expect(
			within(dialog).getByRole('heading', {
				name: en.TYPING.SHORTCUTS,
				level: 3,
			})
		).toBeInTheDocument();
		for (const action of [
			en.TYPING.SHORTCUT_RESTART,
			en.TYPING.SHORTCUT_RESTART_BUTTON,
			en.TYPING.SHORTCUT_DELETE_CHARACTER,
			en.TYPING.SHORTCUT_DELETE_WORD,
		]) {
			expect(within(dialog).getByText(action)).toBeInTheDocument();
		}
		expect(keysShown()).toEqual([
			en.TYPING.KEY_ESC,
			en.TYPING.KEY_TAB,
			en.TYPING.KEY_ENTER,
			en.TYPING.KEY_BACKSPACE,
			en.TYPING.KEY_ALT,
			en.TYPING.KEY_BACKSPACE,
			en.TYPING.KEY_OPTION,
			en.TYPING.KEY_BACKSPACE,
		]);
	});

	it('names the keys in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<TypingSettingsDialog />);

		await userEvent.click(
			screen.getByRole('button', { name: fr.TYPING.SETTINGS })
		);

		expect(keysShown()).toContain(fr.TYPING.KEY_ESC);
		expect(keysShown()).toContain(fr.TYPING.KEY_BACKSPACE);
	});

	it('closes on Escape, focus back on the gear', async () => {
		const gear = renderSettings();
		await userEvent.click(gear);

		await userEvent.keyboard('{Escape}');

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		await waitFor(() => expect(gear).toHaveFocus());
	});
});
