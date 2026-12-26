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

	it('offers Next beside Restart, a link when the next text has an address (plan 11e)', () => {
		renderWithProviders(
			<TypingToolbar
				onRestart={() => {}}
				next={{ to: '/?kind=article&id=a&from=2' }}
			/>
		);

		const next = screen.getByRole('link', { name: en.TYPING.NEXT });
		expect(next).toHaveAttribute('href', '/?kind=article&id=a&from=2');
		// after Restart in the page's order: Tab reaches Restart, then Next
		const restart = screen.getByRole('button', { name: en.TYPING.RESTART });
		expect(
			restart.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// the same look as Restart, its icon drawn, not read
		expect(next).toHaveClass('border-border');
		expect(next.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	it('offers Next as a button when the next text has no address of its own', async () => {
		const onSelect = vi.fn<() => void>();
		renderWithProviders(
			<TypingToolbar onRestart={() => {}} next={{ onSelect }} />
		);

		await userEvent.click(screen.getByRole('button', { name: en.TYPING.NEXT }));

		expect(onSelect).toHaveBeenCalledOnce();
	});

	it('offers no Next without a next text', () => {
		renderWithProviders(<TypingToolbar onRestart={() => {}} />);

		expect(screen.queryByText(en.TYPING.NEXT)).not.toBeInTheDocument();
	});

	it('names Next in French, and lets the two wrap on a narrow screen', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<TypingToolbar onRestart={() => {}} next={{ onSelect: () => {} }} />
		);

		expect(
			screen.getByRole('button', { name: fr.TYPING.NEXT })
		).toBeInTheDocument();
		expect(container.firstElementChild).toHaveClass('flex-wrap');
	});
});
