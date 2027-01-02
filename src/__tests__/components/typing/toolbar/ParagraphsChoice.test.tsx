import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import ParagraphsChoice from '@/components/typing/toolbar/ParagraphsChoice';
import { APP_SETTING } from '@/constants/keys';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { getAppSetting } from '@/utils/storage/localStorageUtils';

/**
 * Renders the choice and gives its group.
 *
 * @param name - The group's name, in the page's language.
 * @returns The group.
 */
function renderChoice(name = en.TYPING.SETTING_PARAGRAPHS) {
	renderWithProviders(<ParagraphsChoice />);
	return screen.getByRole('group', { name });
}

/**
 * Opens the choice with a press on its button.
 *
 * @param group - The choice's group.
 */
async function openChoice(group: HTMLElement) {
	await userEvent.click(within(group).getByRole('button', { expanded: false }));
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe("ParagraphsChoice (owner, 12.13: News' paragraphs in the toolbar)", () => {
	it('shows the count closed, 1 by default; opened, offers 1 to 4, 1 pressed', async () => {
		const group = renderChoice();

		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_1}`
		);
		await openChoice(group);

		const buttons = within(group)
			.getAllByRole('button')
			.filter((button) => button.hasAttribute('aria-pressed'));
		expect(buttons.map((button) => button.textContent)).toEqual([
			en.TYPING.PARAGRAPHS_1,
			en.TYPING.PARAGRAPHS_2,
			en.TYPING.PARAGRAPHS_3,
			en.TYPING.PARAGRAPHS_4,
		]);
		expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
	});

	it('shows the saved count, and presses it opened', async () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { paragraphsPerRun: 3 } })
		);

		const group = renderChoice();

		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_3}`
		);
		await openChoice(group);
		expect(
			within(group).getByRole('button', { name: en.TYPING.PARAGRAPHS_3 })
		).toHaveAttribute('aria-pressed', 'true');
	});

	it('saves a count chosen, as the settings did (11e)', async () => {
		const group = renderChoice();
		await openChoice(group);

		await userEvent.click(
			within(group).getByRole('button', { name: en.TYPING.PARAGRAPHS_2 })
		);

		expect(getAppSetting().typing.paragraphsPerRun).toBe(2);
		// closed again, showing the new count
		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_2}`
		);
	});

	it('is named in French on a French page', async () => {
		await i18n.changeLanguage('fr');

		expect(renderChoice(fr.TYPING.SETTING_PARAGRAPHS)).toBeInTheDocument();
	});
});
