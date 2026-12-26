import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SelectChoice } from '@/components/common/form/SelectChoice';

type Font = 'serif' | 'mono' | 'sans';

const OPTIONS = [
	{ value: 'serif', label: 'Tinos', className: 'font-typing' },
	{ value: 'mono', label: 'IBM Plex Mono', className: 'font-plex-mono' },
	{ value: 'sans', label: 'Figtree' },
] as const;

const DESCRIPTION = 'The font of the text you type.';

interface ChoiceProps {
	/** Told of each choice, after it's shown. */
	onChange: (value: Font) => void;
}

/**
 * The choice as a page uses it: the chosen value kept in state.
 *
 * @param props - What to tell of a choice.
 * @returns The choice.
 */
function Choice({ onChange }: ChoiceProps) {
	const [value, setValue] = useState<Font>('serif');
	return (
		<SelectChoice
			label="Font"
			description={DESCRIPTION}
			options={OPTIONS}
			value={value}
			onChange={(next) => {
				setValue(next);
				onChange(next);
			}}
		/>
	);
}

/**
 * Renders the choice, the first option chosen.
 *
 * @returns The `onChange` spy and the dropdown.
 */
function renderChoice() {
	const onChange = vi.fn();
	renderWithProviders(<Choice onChange={onChange} />);
	return { onChange, select: screen.getByRole('combobox', { name: 'Font' }) };
}

describe('SelectChoice', () => {
	it('is a dropdown named by its label, showing the chosen option', () => {
		const { select } = renderChoice();

		expect(select.tagName).toBe('SELECT');
		expect(select).toHaveDisplayValue('Tinos');
	});

	it('lists every option, in order', () => {
		const { select } = renderChoice();

		expect(
			within(select)
				.getAllByRole('option')
				.map((option) => option.textContent)
		).toEqual(['Tinos', 'IBM Plex Mono', 'Figtree']);
	});

	it('tells the option picked', async () => {
		const { onChange, select } = renderChoice();

		await userEvent.selectOptions(select, 'IBM Plex Mono');

		expect(onChange).toHaveBeenCalledExactlyOnceWith('mono');
		expect(select).toHaveDisplayValue('IBM Plex Mono');
	});

	it('shows one explanation beside its name, the same whatever is picked (owner, 10g)', async () => {
		const { select } = renderChoice();

		expect(screen.getByText(DESCRIPTION)).toBeVisible();
		expect(select).toHaveAccessibleDescription(DESCRIPTION);

		await userEvent.selectOptions(select, 'IBM Plex Mono');

		expect(screen.getByText(DESCRIPTION)).toBeVisible();
		expect(select).toHaveAccessibleDescription(DESCRIPTION);
	});

	it('draws the chosen option in its own classes: a font shows in itself (owner, 10g)', async () => {
		const { select } = renderChoice();
		expect(select).toHaveClass('font-typing');

		await userEvent.selectOptions(select, 'IBM Plex Mono');
		expect(select).toHaveClass('font-plex-mono');
		expect(select).not.toHaveClass('font-typing');

		// an option with no classes of its own: the row's font
		await userEvent.selectOptions(select, 'Figtree');
		expect(select).not.toHaveClass('font-typing');
		expect(select).not.toHaveClass('font-plex-mono');
	});

	it('draws its arrow for the eye only, and keeps its edge in forced colours', () => {
		const { select } = renderChoice();

		// the browser's own arrow is removed (appearance-none) for this one
		expect(select.parentElement!.querySelector('svg')).toHaveAttribute(
			'aria-hidden',
			'true'
		);
		// its background is replaced there, so only a border shows the box
		expect(select).toHaveClass('appearance-none', 'forced-colors:border');
	});
});
