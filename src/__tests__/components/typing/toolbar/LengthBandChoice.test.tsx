import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import LengthBandChoice from '@/components/typing/toolbar/LengthBandChoice';
import { APP_SETTING } from '@/constants/keys';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';
import { getAppSetting } from '@/utils/storage/localStorageUtils';

/**
 * Shows the address, and how it last changed.
 *
 * @returns The two.
 */
function Address() {
	const location = useLocation();
	const how = useNavigationType();
	return (
		<>
			<span data-testid="address">{location.search}</span>
			<span data-testid="how">
				{how}
				{isInPageNavigation(location.state) ? ', in the page' : ''}
			</span>
		</>
	);
}

/**
 * Renders the choice on a quote's address, New Text's address a random
 * quote, and gives its group.
 *
 * @param name - The group's name, in the page's language.
 * @returns The group.
 */
function renderChoice(name = en.TYPING.SETTING_LENGTH) {
	renderWithProviders(
		<>
			<LengthBandChoice newText={{ search: '?kind=quote' }} />
			<Address />
		</>,
		{ route: '/?kind=quote&id=a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' }
	);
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

describe('LengthBandChoice (owner, 12.13: the length of quotes, prose and poems in the toolbar)', () => {
	it('shows the length closed, Any by default; opened, offers Any, Short, Medium and Long, Any pressed', async () => {
		const group = renderChoice();

		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_ANY}`
		);
		await openChoice(group);

		const options = within(group)
			.getAllByRole('button')
			.filter((button) => button.hasAttribute('aria-pressed'));
		expect(options.map((button) => button.textContent)).toEqual([
			en.TYPING.LENGTH_ANY,
			en.TYPING.LENGTH_SHORT,
			en.TYPING.LENGTH_MEDIUM,
			en.TYPING.LENGTH_LONG,
		]);
		expect(options[0]).toHaveAttribute('aria-pressed', 'true');
	});

	it('shows the saved length', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ typing: { lengthBand: 'medium' } })
		);

		const group = renderChoice();

		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_MEDIUM}`
		);
	});

	it('saves a length picked and goes to a new text at once, as the page\'s own change (owner, 12.13: "A new text at once")', async () => {
		const group = renderChoice();
		await openChoice(group);

		await userEvent.click(
			within(group).getByRole('button', { name: en.TYPING.LENGTH_SHORT })
		);

		expect(getAppSetting().typing.lengthBand).toBe('short');
		expect(screen.getByTestId('address')).toHaveTextContent('?kind=quote');
		expect(screen.getByTestId('address')).not.toHaveTextContent('id=');
		// a new entry (Back returns to the text), the page's own: focus and
		// scroll stay
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
		// closed again, showing it, focus back on its button
		const toggle = within(group).getByRole('button');
		expect(toggle).toHaveAccessibleName(
			`${en.TYPING.SETTING_LENGTH} ${en.TYPING.LENGTH_SHORT}`
		);
		expect(toggle).toHaveFocus();
	});

	it('picking the length already chosen only closes it: no new text', async () => {
		const group = renderChoice();
		await openChoice(group);

		await userEvent.click(
			within(group).getByRole('button', { name: en.TYPING.LENGTH_ANY })
		);

		expect(screen.getByTestId('address')).toHaveTextContent('id=');
		expect(screen.getByTestId('how')).toHaveTextContent('POP');
		expect(within(group).getByRole('button')).toHaveAttribute(
			'aria-expanded',
			'false'
		);
	});

	it('is named in French on a French page', async () => {
		await i18n.changeLanguage('fr');

		const group = renderChoice(fr.TYPING.SETTING_LENGTH);

		expect(within(group).getByRole('button')).toHaveAccessibleName(
			`${fr.TYPING.SETTING_LENGTH} ${fr.TYPING.LENGTH_ANY}`
		);
	});
});
