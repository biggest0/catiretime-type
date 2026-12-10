import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { LoadingOverlay } from '@/components/common/feedback/LoadingOverlay';
import { APP_SETTING } from '@/constants/keys';
import { APP_ROOT_ID } from '@/utils/a11y/appInert';

/**
 * Renders the overlay for a visitor with a saved theme.
 *
 * @param themeMode - The saved theme.
 * @param loading - The overlay's `loading` prop.
 * @returns RTL's render result, to re-render with another `loading`.
 */
function renderOverlay(themeMode: 'light' | 'dark', loading = true) {
	localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode }));
	const result = renderWithProviders(<LoadingOverlay loading={loading} />);
	return {
		...result,
		setLoading: (next: boolean) =>
			result.rerender(<LoadingOverlay loading={next} />),
	};
}

/**
 * Adds the element the app renders into, as `index.html` has it, holding a
 * button. (Tests render elsewhere, so the overlay finds none otherwise.)
 *
 * @returns The app's element.
 */
function addAppRoot(): HTMLElement {
	const root = document.createElement('div');
	root.id = APP_ROOT_ID;
	root.innerHTML = '<button type="button">Under the cat</button>';
	document.body.append(root);
	return root;
}

afterEach(() => {
	vi.useRealTimers();
	localStorage.clear();
	document.getElementById(APP_ROOT_ID)?.remove();
});

describe('LoadingOverlay', () => {
	it('shows one light cat and the status text in the light theme', () => {
		renderOverlay('light');

		expect(screen.getByRole('status')).toHaveTextContent('Loading...');
		// alt="" makes the image decorative, so it has no img role
		const images = document.querySelectorAll('img');
		expect(images).toHaveLength(1);
		expect(images[0].getAttribute('src')).toMatch(/cat_loading\.gif$/);
	});

	it('shows the dark cat in the dark theme', () => {
		renderOverlay('dark');

		const images = document.querySelectorAll('img');
		expect(images).toHaveLength(1);
		expect(images[0].getAttribute('src')).toMatch(/cat_loading_dark\.gif$/);
	});

	it('fades out, then disappears, when loading ends', () => {
		vi.useFakeTimers();
		const { setLoading } = renderOverlay('light');

		setLoading(false);

		// still there, fading
		expect(screen.getByRole('status')).toHaveClass('opacity-0');

		act(() => vi.advanceTimersByTime(300));

		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});

	it('comes back when loading starts again', () => {
		vi.useFakeTimers();
		const { setLoading } = renderOverlay('light', false);
		expect(screen.queryByRole('status')).not.toBeInTheDocument();

		setLoading(true);

		expect(screen.getByRole('status')).toHaveClass('opacity-100');
	});

	it('makes the app behind it inert while loading, and is outside it', () => {
		const root = addAppRoot();
		renderOverlay('light');

		expect(root).toHaveAttribute('inert');
		// inside the app, the cat would be inert too
		expect(root).not.toContainElement(screen.getByRole('status'));
	});

	it('gives the app back as soon as loading ends, and lets clicks through while fading', () => {
		vi.useFakeTimers();
		const root = addAppRoot();
		const { setLoading } = renderOverlay('light');

		setLoading(false);

		// not after the fade: the page is usable while the cat fades
		expect(root).not.toHaveAttribute('inert');
		expect(screen.getByRole('status')).toHaveClass('pointer-events-none');
	});

	it('gives the app back when it goes away while loading', () => {
		const root = addAppRoot();
		const { unmount } = renderOverlay('light');

		unmount();

		expect(root).not.toHaveAttribute('inert');
	});
});
