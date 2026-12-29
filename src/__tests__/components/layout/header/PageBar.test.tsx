import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { Header } from '@/components/layout/header/Header';
import { PageBar } from '@/components/layout/header/PageBar';
import en from '@/i18n/en/common.json';

/**
 * A page that puts a button in the header's bar and keeps a line of its
 * own, the button's clicks counted in the page's state.
 *
 * @returns The page.
 */
function PageWithBar() {
	const [clicks, setClicks] = useState(0);
	return (
		<>
			<PageBar>
				<button type="button" onClick={() => setClicks(clicks + 1)}>
					Pick
				</button>
			</PageBar>
			<p>Clicked {clicks}</p>
		</>
	);
}

/**
 * Renders the header and a page under it, as the app's layout does.
 *
 * @param page - The page.
 * @returns The bar element and Testing Library's result.
 */
function renderLayout(page: ReactNode) {
	const result = renderWithProviders(
		<>
			<Header />
			<main>{page}</main>
		</>
	);
	const bar = () =>
		screen.getByRole('banner').querySelector<HTMLElement>('[data-page-bar]')!;
	return { bar, ...result };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('PageBar (0.7.1)', () => {
	it('gives the header an empty bar under the brand row while no page fills it', () => {
		const { bar } = renderLayout(<p>A page</p>);

		expect(bar()).toBeEmptyDOMElement();
		// after the brand row: its menu buttons come first
		const [menuButton] = within(screen.getByRole('banner')).getAllByRole(
			'button',
			{ name: en.NAVIGATION.MENU }
		);
		expect(
			menuButton.compareDocumentPosition(bar()) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it("draws a page's controls in the header's bar, the rest of the page where it is", () => {
		const { bar } = renderLayout(<PageWithBar />);

		expect(within(bar()).getByRole('button', { name: 'Pick' })).toBeVisible();
		expect(
			within(screen.getByRole('main')).getByText('Clicked 0')
		).toBeVisible();
		expect(within(bar()).queryByText('Clicked 0')).not.toBeInTheDocument();
	});

	it("keeps them the page's: a click there changes the page's state", async () => {
		const { bar } = renderLayout(<PageWithBar />);

		await userEvent.click(within(bar()).getByRole('button', { name: 'Pick' }));

		expect(screen.getByText('Clicked 1')).toBeVisible();
	});

	it('empties the bar when the page goes', () => {
		const { bar, rerender } = renderLayout(<PageWithBar />);

		rerender(
			<>
				<Header />
				<main>
					<p>Another page</p>
				</main>
			</>
		);

		expect(bar()).toBeEmptyDOMElement();
	});

	it('fails loudly outside its provider', () => {
		// React logs the error it throws; keep the test's output clean
		vi.spyOn(console, 'error').mockImplementation(() => {});

		expect(() => render(<PageBar>Pick</PageBar>)).toThrow(/PageBarProvider/);
	});
});
