import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PressedChoice } from '@/components/common/form/PressedChoice';

const OPTIONS = [
	{ value: 'a', label: 'Alpha' },
	{ value: 'b', label: 'Beta', lang: 'fr' },
] as const;

/**
 * Renders the row with Alpha chosen.
 *
 * @param onChoose - Told which option was chosen.
 * @returns The group.
 */
function renderRow(onChoose = vi.fn()) {
	renderWithProviders(
		<PressedChoice
			label="Letter"
			options={OPTIONS}
			value="a"
			onChoose={onChoose}
		/>
	);
	return screen.getByRole('group', { name: 'Letter' });
}

describe('PressedChoice (12.8: the style row and the language row, one look)', () => {
	it('draws the options as one group named by its label, the chosen one pressed', () => {
		const group = renderRow();

		expect(
			within(group).getByRole('button', { name: 'Alpha' })
		).toHaveAttribute('aria-pressed', 'true');
		expect(within(group).getByRole('button', { name: 'Beta' })).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	});

	it('marks the chosen one by more than its background', () => {
		const group = renderRow();

		// current-item: underlined in Classic, bold in Modern
		expect(within(group).getByRole('button', { name: 'Alpha' })).toHaveClass(
			'current-item'
		);
		expect(within(group).getByRole('button', { name: 'Beta' })).not.toHaveClass(
			'current-item'
		);
	});

	it('gives an option its language when it has one', () => {
		const group = renderRow();

		expect(within(group).getByRole('button', { name: 'Beta' })).toHaveAttribute(
			'lang',
			'fr'
		);
		expect(
			within(group).getByRole('button', { name: 'Alpha' })
		).not.toHaveAttribute('lang');
	});

	it('tells which option was chosen', async () => {
		const onChoose = vi.fn();
		const group = renderRow(onChoose);

		await userEvent.click(within(group).getByRole('button', { name: 'Beta' }));

		expect(onChoose).toHaveBeenCalledWith('b');
	});
});
