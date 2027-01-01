import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingToolbar from '@/components/typing/toolbar/TypingToolbar';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { isInPageNavigation } from '@/utils/a11y/inPageNavigation';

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

		expect(container.firstElementChild).toHaveClass(
			'mt-10',
			'md:mt-30',
			'justify-center'
		);
		// the outline variant's border
		expect(button).toHaveClass('border-border');
		// the icon is drawn, not read: the button's name is its word
		expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	it("keeps 40 px above it under a finished run's results, on every screen (owner, 12.5j-5)", () => {
		const { container } = renderWithProviders(
			<TypingToolbar onRestart={() => {}} finished />
		);

		expect(container.firstElementChild).toHaveClass('mt-10');
		expect(container.firstElementChild).not.toHaveClass('md:mt-30');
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

	it('offers no Next without a next text', () => {
		renderWithProviders(<TypingToolbar onRestart={() => {}} />);

		expect(screen.queryByText(en.TYPING.NEXT)).not.toBeInTheDocument();
	});

	it('names Next in French, and lets the two wrap on a narrow screen', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<TypingToolbar onRestart={() => {}} next={{ to: '/?kind=practice' }} />
		);

		expect(
			screen.getByRole('link', { name: fr.TYPING.NEXT })
		).toBeInTheDocument();
		expect(container.firstElementChild).toHaveClass('flex-wrap');
	});

	it("offers New Text beside Restart, another text of the kind, as the page's own change (owner, 0.7.1)", async () => {
		const user = userEvent.setup();
		renderWithProviders(
			<>
				<TypingToolbar
					onRestart={() => {}}
					newText={{ search: '?kind=article' }}
				/>
				<Address />
			</>,
			{ route: '/?kind=article&id=a' }
		);

		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(newText).toHaveAttribute('href', '/?kind=article');
		// after Restart in the page's order: Tab reaches Restart, then New Text
		const restart = screen.getByRole('button', { name: en.TYPING.RESTART });
		expect(
			restart.compareDocumentPosition(newText) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		// Restart's look, its name drawn on every screen, its icon not read
		expect(newText).toHaveClass('border-border');
		expect(newText.querySelector('.sr-only')).toBeNull();
		expect(newText.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

		await user.click(newText);

		// a new entry (Back returns), focus and scroll left to the page
		await waitFor(() =>
			expect(screen.getByTestId('address').textContent).toBe('?kind=article')
		);
		expect(screen.getByTestId('how')).toHaveTextContent('PUSH, in the page');
	});

	it('offers no New Text without one', () => {
		renderWithProviders(<TypingToolbar onRestart={() => {}} />);

		expect(screen.queryByText(en.TYPING.NEW_TEXT)).not.toBeInTheDocument();
	});

	it('names New Text in French', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(
			<TypingToolbar onRestart={() => {}} newText="/fr/?kind=practice" />
		);

		expect(
			screen.getByRole('link', { name: fr.TYPING.NEW_TEXT })
		).toHaveAttribute('href', '/fr/?kind=practice');
	});

	it('tells when New Text is pressed, and puts focus on it when asked (owner, 0.7.1)', async () => {
		const user = userEvent.setup();
		const onNewText = vi.fn<() => void>();
		const { rerender } = renderWithProviders(
			<TypingToolbar
				onRestart={() => {}}
				newText="/?kind=article"
				onNewText={onNewText}
			/>
		);
		const newText = screen.getByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(newText).not.toHaveFocus();

		await user.click(newText);
		expect(onNewText).toHaveBeenCalledOnce();

		// the text it asked for came (the page says so): focus back on it
		newText.blur();
		rerender(
			<TypingToolbar
				onRestart={() => {}}
				newText="/?kind=article"
				onNewText={onNewText}
				focusNewText
			/>
		);
		expect(newText).toHaveFocus();
	});
});
