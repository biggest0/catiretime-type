import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SelectChoice } from '@/components/common/form/SelectChoice';

type Font = 'serif' | 'mono' | 'sans';

const OPTIONS = [
	{ value: 'serif', label: 'Tinos', description: 'The style’s own.' },
	{ value: 'mono', label: 'IBM Plex Mono', description: 'All as wide.' },
	{ value: 'sans', label: 'Figtree', description: 'Rounder.' },
] as const;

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

	it("shows the chosen option's explanation beside its name, and is described by it", () => {
		const { select } = renderChoice();

		expect(screen.getByText('The style’s own.')).toBeVisible();
		expect(select).toHaveAccessibleDescription('The style’s own.');
	});

	it('tells the option picked, and then explains it', async () => {
		const { onChange, select } = renderChoice();

		await userEvent.selectOptions(select, 'IBM Plex Mono');

		expect(onChange).toHaveBeenCalledExactlyOnceWith('mono');
		expect(select).toHaveDisplayValue('IBM Plex Mono');
		expect(select).toHaveAccessibleDescription('All as wide.');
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
