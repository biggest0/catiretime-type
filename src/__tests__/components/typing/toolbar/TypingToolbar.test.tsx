import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingToolbar from '@/components/typing/toolbar/TypingToolbar';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('TypingToolbar', () => {
	it('restarts the run from its Restart button', async () => {
		const onRestart = vi.fn<() => void>();
		renderWithProviders(<TypingToolbar onRestart={onRestart} />);

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);

		expect(onRestart).toHaveBeenCalledOnce();
	});

	it('names the button in French', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<TypingToolbar onRestart={() => {}} />);

		expect(
			screen.getByRole('button', { name: fr.TYPING.RESTART })
		).toBeInTheDocument();
	});

	it('stands apart, centred under the text, with a border to spot it', () => {
		const { container } = renderWithProviders(
			<TypingToolbar onRestart={() => {}} />
		);
		const button = screen.getByRole('button');

		expect(container.firstElementChild).toHaveClass('mt-10', 'justify-center');
		// the outline variant's border
		expect(button).toHaveClass('border-border');
		// the icon is drawn, not read: the button's name is its word
		expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});
});
