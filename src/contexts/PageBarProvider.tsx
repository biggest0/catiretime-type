import { useMemo, useState, type ReactNode } from 'react';

import {
	PageBarContext,
	type PageBarContextValue,
} from '@/contexts/pageBarContext';

interface PageBarProviderProps {
	children: ReactNode;
}

/**
 * Holds the header's bar under the brand row (0.7.1), where a page can put
 * its own controls with `PageBar`: the typing page's kind, search and
 * gear. Wraps the header and `<main>` (`App.tsx`), so the header can give
 * the bar's element and the page can reach it.
 *
 * The element is state, not a ref: a page drawn before it existed (the
 * first render) draws again once it does. The header's `ref` sets it while
 * React commits, and React draws again before the screen is painted, so
 * no frame shows the page without its bar.
 *
 * @param props.children - The header and the page.
 * @returns The provider.
 */
export function PageBarProvider({ children }: PageBarProviderProps) {
	const [bar, setBar] = useState<HTMLElement | null>(null);
	const value = useMemo<PageBarContextValue>(() => ({ bar, setBar }), [bar]);

	return <PageBarContext value={value}>{children}</PageBarContext>;
}
