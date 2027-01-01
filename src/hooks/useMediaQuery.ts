import { useCallback, useSyncExternalStore } from 'react';

/**
 * Whether a media query matches, kept in step as the window changes (it
 * crosses the width, say): the typing toolbar's choices move between the
 * header's bar and the page at 1024 px (12.13a). Read while rendering, so
 * the first drawing is already right.
 *
 * @param query - The media query, e.g. `'(min-width: 64rem)'`.
 * @returns Whether it matches now.
 */
export function useMediaQuery(query: string): boolean {
	// told of each change of the query's answer
	const subscribe = useCallback(
		(onChange: () => void) => {
			const list = window.matchMedia(query);
			list.addEventListener('change', onChange);
			return () => list.removeEventListener('change', onChange);
		},
		[query]
	);
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(query).matches
	);
}
