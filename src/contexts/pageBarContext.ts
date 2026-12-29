import { createContext } from 'react';

/** What `usePageBar()` gives. */
export interface PageBarContextValue {
	/**
	 * The header's bar under the brand row, once it's drawn: `null` on the
	 * first render, before React has made the element.
	 */
	bar: HTMLElement | null;
	/** The bar element's `ref` (`PageBarSlot`, in the header). */
	setBar: (element: HTMLElement | null) => void;
}

/**
 * Carries the header's bar from `PageBarProvider` to `usePageBar()`. It's
 * `undefined` outside the provider, which the hook turns into an error.
 *
 * Its own file, as `appSettingContext.ts`: a file that exports a component
 * (the provider) must export nothing else, or Fast Refresh can't update it.
 */
export const PageBarContext = createContext<PageBarContextValue | undefined>(
	undefined
);
