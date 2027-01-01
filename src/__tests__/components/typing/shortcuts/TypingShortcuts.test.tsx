import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingShortcuts from '@/components/typing/shortcuts/TypingShortcuts';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

/**
 * Each shortcut shown: its keys and what they do, in order.
 *
 * @returns One `[keys, description]` pair per shortcut.
 */
function shortcutsShown() {
	// a <dl> has no role: its terms read as terms, its descriptions as
	// descriptions
	const region = screen.getByRole('region', { name: en.TYPING.SHORTCUTS });
	return [...region.querySelectorAll('dt')].map((term) => [
		[...term.querySelectorAll('kbd')].map((key) => key.textContent),
		term.nextElementSibling?.textContent,
	]);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('TypingShortcuts (owner, 12.11: on the typing page, under Restart)', () => {
	it('lists the three shortcuts, their keys then what they do, Alt or Option for a word (owner, 12.11: "alt/ Option + backspace delete a word, that way its only 3")', () => {
		renderWithProviders(<TypingShortcuts />);

		expect(shortcutsShown()).toEqual([
			[[en.TYPING.KEY_ESC], en.TYPING.SHORTCUT_RESTART_TEXT],
			[[en.TYPING.KEY_BACKSPACE], en.TYPING.SHORTCUT_DELETE_CHARACTER],
			[
				[en.TYPING.KEY_ALT, en.TYPING.KEY_OPTION, en.TYPING.KEY_BACKSPACE],
				en.TYPING.SHORTCUT_DELETE_WORD,
			],
		]);
	});

	it('draws Alt or Option, then Backspace: "Alt / Option + Backspace"', () => {
		renderWithProviders(<TypingShortcuts />);

		const region = screen.getByRole('region', { name: en.TYPING.SHORTCUTS });
		const word = [...region.querySelectorAll('dt')][2];
		expect(word.textContent).toBe(
			`${en.TYPING.KEY_ALT} / ${en.TYPING.KEY_OPTION} + ${en.TYPING.KEY_BACKSPACE}`
		);
	});

	it('names the keys in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<TypingShortcuts />);

		const list = screen.getByRole('region', { name: fr.TYPING.SHORTCUTS });
		expect(within(list).getAllByText(fr.TYPING.KEY_BACKSPACE)).toHaveLength(2);
		expect(within(list).getByText(fr.TYPING.KEY_ESC)).toBeInTheDocument();
		expect(
			within(list).getByText(fr.TYPING.SHORTCUT_RESTART_TEXT)
		).toBeInTheDocument();
	});
});
