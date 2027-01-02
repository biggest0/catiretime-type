import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubLayout } from '@/__tests__/helpers/layoutStubs';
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

	it("is as tall as the bar's other controls, 36 px (min-h-9), wrapping only where its line is narrower than it (12.13b: no sideways scroll)", () => {
		const group = renderRow();

		expect(group).toHaveClass('min-h-9', 'max-w-full', 'flex-wrap');
		expect(group).not.toHaveClass('h-9');
	});

	it('draws all its text in the dropdown\'s colour, the chosen option told by its chip and current-item (owner, 12.13a: "This extra contrast change is not needed")', async () => {
		const group = renderRow();

		const toggle = within(group).getByRole('button');
		expect(toggle).toHaveClass('text-foreground');
		expect(within(toggle).getByText('Alpha')).toHaveClass('text-foreground');
		await openRow(group);
		for (const name of ['Alpha', 'Beta']) {
			const option = within(group).getByRole('button', { name });
			expect(option).toHaveClass('text-foreground');
			expect(option).not.toHaveClass('text-foreground-secondary');
		}
		expect(toggle).not.toHaveClass('text-foreground-secondary');
	});
});

/**
 * Renders the choice in a toolbar's row 300 px wide beside another item
 * 100 px wide, the choice's box as wide as given, closed and open, and
 * beside it in its slot a box as wide as given (none: 0).
 *
 * @param closedWidth - The box's width closed.
 * @param openWidth - The box's width open.
 * @param siblingWidth - The width of the box beside it in its slot.
 * @returns The group.
 */
function renderInRow(closedWidth: number, openWidth: number, siblingWidth = 0) {
	stubLayout((element) => {
		const box = (width: number) => ({ left: 0, top: 0, width, height: 36 });
		if (element.hasAttribute('data-toolbar-row')) return box(300);
		if (element.dataset.testid === 'other') return box(100);
		if (element.dataset.testid === 'sibling') return box(siblingWidth);
		if (element.getAttribute('role') === 'group') {
			const open = element.querySelector('[aria-expanded="true"]');
			return box(open ? openWidth : closedWidth);
		}
		return box(0);
	});
	renderWithProviders(
		<div data-toolbar-row="">
			<span data-testid="other">Kind</span>
			<div>
				<span data-testid="sibling">Beside</span>
				<ToolbarChoice
					label="Letter"
					options={OPTIONS}
					value="a"
					onChoose={() => {}}
				/>
			</div>
		</div>
	);
	return screen.getByRole('group', { name: 'Letter' });
}

describe("ToolbarChoice in a toolbar's row (owner, 12.13a: opened, it takes the row where it doesn't fit)", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('opened wider than the room the row leaves, takes the row until closed', async () => {
		// the row leaves 200 px: 300 less the other item's 100
		const group = renderInRow(150, 260);
		expect(group).not.toHaveAttribute('data-takes-row');

		const toggle = await openRow(group);
		expect(group).toHaveAttribute('data-takes-row');

		await userEvent.keyboard('{Escape}');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(group).not.toHaveAttribute('data-takes-row');
	});

	it("counts the boxes beside it in its slot as taken room (12.13c: a drill's three)", async () => {
		// 300 less the other item's 100 and the box beside it's 60: 140
		const group = renderInRow(100, 150, 60);

		await openRow(group);

		expect(group).toHaveAttribute('data-takes-row');
	});

	it('opened within the room, stays beside the rest', async () => {
		const group = renderInRow(150, 190);

		await openRow(group);

		expect(group).not.toHaveAttribute('data-takes-row');
	});
});
