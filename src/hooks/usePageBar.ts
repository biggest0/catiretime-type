import { useContext } from 'react';

import {
	PageBarContext,
	type PageBarContextValue,
} from '@/contexts/pageBarContext';

/**
 * Reads the header's bar under the brand row (0.7.1): its element, and the
 * `ref` that sets it.
 *
 * @returns The bar's element (`null` until it's drawn) and its setter.
 * @throws When called outside `PageBarProvider`, so a missing provider
 * fails loudly instead of leaving a page's controls nowhere.
 */
export function usePageBar(): PageBarContextValue {
	const context = useContext(PageBarContext);
	if (!context) {
		throw new Error('usePageBar must be used within PageBarProvider');
	}
	return context;
}
