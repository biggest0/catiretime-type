import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';

const OPTIONS = [
	{ value: 'a', label: 'Alpha' },
	{ value: 'b', label: 'Beta' },
] as const;

/**
 * Renders the choice with a value chosen, or none, and a button outside it.
 *
 * @param value - The chosen option's value, or `null`.
 * @param onChoose - Told which option was chosen.
 * @returns The group.
 */
function renderRow(value: 'a' | 'b' | null = 'a', onChoose = vi.fn()) {
	renderWithProviders(
		<>
			<ToolbarChoice
				label="Letter"
				options={OPTIONS}
				value={value}
				onChoose={onChoose}
			/>
			<button type="button">Elsewhere</button>
		</>
	);
	return screen.getByRole('group', { name: 'Letter' });
}

/**
 * Opens the choice with a press on its button.
 *
 * @param group - The choice's group.
 * @returns The button that opens and closes it.
 */
async function openRow(group: HTMLElement) {
	const toggle = within(group).getByRole('button', { expanded: false });
	await userEvent.click(toggle);
	return toggle;
}

describe("ToolbarChoice (12.13a: a kind's choices in the typing toolbar)", () => {
	it('is closed at first: one button, its label and the chosen option, collapsed (owner, 12.13a: "just have Paragraph and when clicked it\'ll expand out")', () => {
		const group = renderRow();

		const buttons = within(group).getAllByRole('button');
		expect(buttons).toHaveLength(1);
		expect(buttons[0]).toHaveAccessibleName('Letter Alpha');
		expect(buttons[0]).toHaveAttribute('aria-expanded', 'false');
		// the chosen option drawn as it is pressed when open
		expect(within(buttons[0]).getByText('Alpha')).toHaveClass('current-item');
	});

	it('opens on a press: every option shown, the chosen one pressed and focused', async () => {
		const group = renderRow();

		const toggle = await openRow(group);

		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(toggle).toHaveAccessibleName('Letter');
		const alpha = within(group).getByRole('button', { name: 'Alpha' });
		const beta = within(group).getByRole('button', { name: 'Beta' });
		expect(alpha).toHaveAttribute('aria-pressed', 'true');
		expect(beta).toHaveAttribute('aria-pressed', 'false');
		// current-item: underlined in Classic, bold in Modern
		expect(alpha).toHaveClass('current-item');
		expect(beta).not.toHaveClass('current-item');
		expect(alpha).toHaveFocus();
	});

	it('shows its label alone while closed, and presses none open, when no option is chosen', async () => {
		const group = renderRow(null);

		const toggle = within(group).getByRole('button');
		expect(toggle).toHaveAccessibleName('Letter');
		await openRow(group);

		for (const name of ['Alpha', 'Beta']) {
			expect(within(group).getByRole('button', { name })).toHaveAttribute(
				'aria-pressed',
				'false'
			);
		}
	});

	it('tells which option was chosen, then closes, focus back on its button', async () => {
		const onChoose = vi.fn();
		const group = renderRow('a', onChoose);
		const toggle = await openRow(group);

		await userEvent.click(within(group).getByRole('button', { name: 'Beta' }));

		expect(onChoose).toHaveBeenCalledWith('b');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(
			within(group).queryByRole('button', { name: 'Beta' })
		).not.toBeInTheDocument();
		expect(toggle).toHaveFocus();
	});

	it('closes on Esc, focus back on its button', async () => {
		const group = renderRow();
		const toggle = await openRow(group);

		await userEvent.keyboard('{Escape}');

		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(toggle).toHaveFocus();
	});

	it('closes on a press outside it, focus left where it went', async () => {
		const group = renderRow();
		const toggle = await openRow(group);

		const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
		await userEvent.click(elsewhere);

		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(elsewhere).toHaveFocus();
	});

	it('closes when focus moves out of it (Tab, or a letter sent to the text)', async () => {
		const group = renderRow();
		const toggle = await openRow(group);

		// from Alpha, past Beta, out of the group
		await userEvent.tab();
		await userEvent.tab();

		expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
	});

	it('draws its label in the same box as the options, open or closed, as the bar\'s other controls (owner, 12.13a: "should be in the same box")', async () => {
		const group = renderRow();

		// the group is the box: the label and the buttons inside it
		expect(group).toHaveClass('bg-muted', 'rounded-lg');
		expect(group).toContainElement(within(group).getByText('Letter'));
		await openRow(group);
		expect(group).toContainElement(
			within(group).getByRole('button', { name: 'Alpha' })
		);
	});

	it("is as tall as the bar's other controls: 36 px (h-9)", () => {
		expect(renderRow()).toHaveClass('h-9');
	});
});
