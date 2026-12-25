import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/Dialog';
import en from '@/i18n/en/common.json';

/**
 * Renders a closed dialog with a title and a description.
 *
 * @param showCloseButton - Whether the panel has its close button.
 * @returns The trigger button.
 */
function renderDialog(showCloseButton?: boolean) {
	renderWithProviders(
		<Dialog>
			<DialogTrigger>Open</DialogTrigger>
			<DialogContent showCloseButton={showCloseButton} className="max-w-sm">
				<DialogHeader>
					<DialogTitle>Settings</DialogTitle>
					<DialogDescription>Choose how it works.</DialogDescription>
				</DialogHeader>
			</DialogContent>
		</Dialog>
	);
	return screen.getByRole('button', { name: 'Open' });
}

describe('Dialog', () => {
	it('opens as a dialog named by its title and described by its description', async () => {
		const trigger = renderDialog();
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

		await userEvent.click(trigger);

		const dialog = screen.getByRole('dialog', { name: 'Settings' });
		expect(dialog).toHaveAccessibleDescription('Choose how it works.');
		// the page's own classes reach the panel
		expect(dialog).toHaveClass('max-w-sm');
	});

	it('closes from its translated close button and gives focus back', async () => {
		const trigger = renderDialog();
		await userEvent.click(trigger);

		await userEvent.click(
			screen.getByRole('button', { name: en.COMMON.CLOSE })
		);

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
		// focus comes back a moment after the dialog has gone
		await waitFor(() => expect(trigger).toHaveFocus());
	});

	it('closes on Escape', async () => {
		await userEvent.click(renderDialog());

		await userEvent.keyboard('{Escape}');

		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});

	it('leaves the close button out when asked', async () => {
		await userEvent.click(renderDialog(false));

		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: en.COMMON.CLOSE })
		).not.toBeInTheDocument();
	});

	it('writes its title as a label of the page’s style (capitals in Classic only)', async () => {
		await userEvent.click(renderDialog());

		const title = screen.getByRole('heading', { name: 'Settings' });
		expect(title).toHaveClass('label-case', 'label-tracking');
		// capitals and spacing in every style would ignore Modern (plan 3.2b)
		expect(title).not.toHaveClass('uppercase');
		expect(title).not.toHaveClass('tracking-wider');
	});
});
