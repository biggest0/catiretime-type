import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import FocusOverlay from '@/components/typing/surface/FocusOverlay';
import en from '@/i18n/en/common.json';
import { MAIN_CONTENT_ID } from '@/utils/a11y/pageFocus';

/**
 * Renders the overlay inside a page like the app's: `<main>` with its
 * heading (where `focusPageStart()` puts focus) and a link.
 *
 * @returns The spy it calls, the page, its heading, the link and the result.
 */
function renderOverlay() {
	const onFocusRequest = vi.fn<() => void>();
	const result = renderWithProviders(
		<main id={MAIN_CONTENT_ID} tabIndex={-1}>
			<h1 tabIndex={-1}>Page</h1>
			<a href="#somewhere">A link</a>
			<FocusOverlay onFocusRequest={onFocusRequest} />
		</main>
	);
	return {
		onFocusRequest,
		page: screen.getByRole('main'),
		heading: screen.getByRole('heading'),
		link: screen.getByRole('link'),
		...result,
	};
}

describe('FocusOverlay', () => {
	it('says how to start, hidden from screen readers', () => {
		renderOverlay();
		const hint = screen.getByText(en.TYPING.FOCUS_HINT);

		expect(hint.closest('[aria-hidden="true"]')).not.toBeNull();
	});

	it('covers the text with frosted glass', () => {
		renderOverlay();
		const overlay = screen.getByText(en.TYPING.FOCUS_HINT).parentElement;

		expect(overlay).toHaveClass(
			'absolute',
			'inset-0',
			'supports-backdrop-filter:bg-background-glass',
			'supports-backdrop-filter:backdrop-blur-sm'
		);
	});

	it('asks for focus when a character is typed with nothing focused', () => {
		const { onFocusRequest } = renderOverlay();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(onFocusRequest).toHaveBeenCalledOnce();
	});

	it.each(['page', 'heading'] as const)(
		'asks for focus when focus is on the %s (where a navigation puts it)',
		(target) => {
			const rendered = renderOverlay();
			const element = rendered[target];
			element.focus();

			fireEvent.keyDown(element, { key: 'a' });

			expect(rendered.onFocusRequest).toHaveBeenCalledOnce();
		}
	);

	it('leaves the key to a link or button that has focus', () => {
		const { onFocusRequest, link } = renderOverlay();
		link.focus();

		fireEvent.keyDown(link, { key: 'a' });

		expect(onFocusRequest).not.toHaveBeenCalled();
	});

	it.each([
		['Tab, which moves focus', { key: 'Tab' }],
		['a space, which scrolls the page', { key: ' ' }],
		['an arrow, which scrolls the page', { key: 'ArrowDown' }],
		['a Ctrl shortcut', { key: 'f', ctrlKey: true }],
		['a Cmd shortcut', { key: 'f', metaKey: true }],
	])('ignores %s', (_, key) => {
		const { onFocusRequest } = renderOverlay();

		fireEvent.keyDown(document.body, key);

		expect(onFocusRequest).not.toHaveBeenCalled();
	});

	it('stops listening once it is gone', () => {
		const { onFocusRequest, unmount } = renderOverlay();
		unmount();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(onFocusRequest).not.toHaveBeenCalled();
	});
});
