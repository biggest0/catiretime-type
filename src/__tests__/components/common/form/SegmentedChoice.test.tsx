import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { SegmentedChoice } from '@/components/common/form/SegmentedChoice';

type Mode = 'lenient' | 'strict';

const OPTIONS = [
	{ value: 'lenient', label: 'Lenient', description: 'You carry on.' },
	{ value: 'strict', label: 'Strict', description: 'The caret waits.' },
] as const;

interface ChoiceProps {
	/** Told of each choice, after it's shown. */
	onChange: (value: Mode) => void;
}

/**
 * The choice as a page uses it: the chosen value kept in state.
 *
 * @param props - What to tell of a choice.
 * @returns The choice.
 */
function Choice({ onChange }: ChoiceProps) {
	const [value, setValue] = useState<Mode>('lenient');
	return (
		<SegmentedChoice
			label="Mistakes"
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
 * Renders the choice, Lenient chosen.
 *
 * @returns The `onChange` spy.
 */
function renderChoice() {
	const onChange = vi.fn();
	renderWithProviders(<Choice onChange={onChange} />);
	return onChange;
}

/**
 * One option.
 *
 * @param name - Its label.
 * @returns Its radio.
 */
function option(name: string) {
	return screen.getByRole('radio', { name });
}

describe('SegmentedChoice', () => {
	it('is a radio group named by its label, each option a radio named by its own', () => {
		renderChoice();

		expect(
			screen.getByRole('radiogroup', { name: 'Mistakes' })
		).toBeInTheDocument();
		expect(screen.getAllByRole('radio')).toHaveLength(2);
	});

	it('checks the chosen option and shows its explanation beside the name', () => {
		renderChoice();

		expect(option('Lenient')).toBeChecked();
		expect(option('Strict')).not.toBeChecked();
		// the shown explanation is a paragraph; each option's own, for screen
		// readers, is a hidden span
		expect(screen.getByText('You carry on.', { selector: 'p' })).toBeVisible();
		expect(
			screen.queryByText('The caret waits.', { selector: 'p' })
		).not.toBeInTheDocument();
	});

	it('describes each option to screen readers with its own explanation', () => {
		renderChoice();

		// the one shown is the chosen option's: each radio carries its own
		expect(option('Lenient')).toHaveAccessibleDescription('You carry on.');
		expect(option('Strict')).toHaveAccessibleDescription('The caret waits.');
	});

	it('tells of an option picked, and shows its explanation', async () => {
		const onChange = renderChoice();

		await userEvent.click(option('Strict'));

		expect(onChange).toHaveBeenCalledWith('strict');
		expect(option('Strict')).toBeChecked();
		expect(
			screen.getByText('The caret waits.', { selector: 'p' })
		).toBeVisible();
	});

	it('moves and chooses with the arrow keys, as a radio group does', async () => {
		const onChange = renderChoice();
		option('Lenient').focus();

		await userEvent.keyboard('{ArrowRight}');

		expect(option('Strict')).toHaveFocus();
		expect(onChange).toHaveBeenCalledWith('strict');
	});

	it('marks the chosen option by more than its background', () => {
		renderChoice();

		// underlined (Classic) or bold (Modern), and the system's highlight
		// in forced colours, where a background colour is replaced
		const chosen = option('Lenient').className;
		expect(chosen).toContain('data-checked:current-item');
		expect(chosen).toContain('forced-colors:data-checked:bg-[Highlight]');
		expect(chosen).toContain(
			'forced-colors:data-checked:forced-color-adjust-none'
		);
	});

	it('puts the name and explanation on the left, the options on the right, from sm', () => {
		renderChoice();

		const group = screen.getByRole('radiogroup');
		expect(group.parentElement).toHaveClass(
			'sm:flex-row',
			'sm:justify-between'
		);
		// the name comes first in the page's order
		expect(
			screen.getByText('Mistakes').compareDocumentPosition(group) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('draws its options two by two, wrapping between pairs where a row is too narrow (owner, 12.5d)', async () => {
		const four = ['Any', 'Short', 'Medium', 'Long'].map((label) => ({
			value: label.toLowerCase(),
			label,
			description: `${label} texts.`,
		}));
		renderWithProviders(
			<SegmentedChoice
				label="Length"
				options={four}
				value="any"
				onChange={() => {}}
			/>
		);

		const group = screen.getByRole('radiogroup');
		// jsdom draws nothing: e2e/language.spec.ts measures the wrap at 320 px
		expect(group).toHaveClass('flex-wrap');
		const pairs = [...group.children];
		expect(pairs.map((pair) => pair.textContent)).toEqual([
			'AnyShort',
			'MediumLong',
		]);
		for (const pair of pairs) expect(pair).toHaveClass('whitespace-nowrap');
		// still one radio group: the arrows go on across the pairs
		option('Short').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(option('Medium')).toHaveFocus();
	});
});
