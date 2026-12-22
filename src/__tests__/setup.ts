/**
 * Vitest global setup file.
 *
 * - Imports @testing-library/jest-dom to add custom DOM matchers
 *   (toBeInTheDocument, toHaveTextContent, etc.) to every test file.
 * - Runs RTL cleanup after each test to unmount rendered components and
 *   clear the DOM, preventing state leaking between tests.
 * - Stubs window.matchMedia, which jsdom does not implement. AppSettingProvider
 *   reads it to resolve the "system" theme, so without this every test that
 *   mounts the provider dies with "window.matchMedia is not a function".
 * - Gives each test a still `ResizeObserver` and `document.fonts`, which
 *   jsdom doesn't have either: the typing surface uses both as it mounts,
 *   and the home page shows it (plan 9.3d), so any test that renders the
 *   app needs them. They never fire; a test that needs them to,
 *   installs `layoutStubs.ts`'s fakes over these.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

/**
 * Minimal MediaQueryList: reports "no match" and accepts listeners without
 * firing them. Tests that need a specific preference should override this per
 * test rather than relying on a global default.
 */
if (!window.matchMedia) {
	window.matchMedia = vi.fn().mockImplementation((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		addListener: vi.fn(),
		removeListener: vi.fn(),
		dispatchEvent: vi.fn(),
	}));
}

/** A `ResizeObserver` that watches nothing and never calls back. */
class StillResizeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}

// before each test: layoutStubs.ts's removeFontSet() deletes the property,
// and the next test must find it again
beforeEach(() => {
	// typeof: the DOM types say every window has both, so `in` would narrow
	// it to never
	if (typeof window.ResizeObserver === 'undefined') {
		window.ResizeObserver =
			StillResizeObserver as unknown as typeof ResizeObserver;
	}
	if (typeof document.fonts === 'undefined') {
		// every font loaded, and none ever starts loading
		Object.defineProperty(document, 'fonts', {
			value: {
				ready: Promise.resolve(),
				addEventListener: () => {},
				removeEventListener: () => {},
			},
			configurable: true,
		});
	}
});

afterEach(() => {
	cleanup();
});
