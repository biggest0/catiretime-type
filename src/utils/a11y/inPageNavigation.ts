/**
 * The state of a navigation whose page moves focus and scroll itself (plan
 * 11f): a filter or a page of a list, where the address changes so Back
 * and a shared link keep the choice, but the visitor stays where they
 * are. Pass it as a link's `state`
 * (`<Link to={…} state={IN_PAGE_NAVIGATION}>`); `RouteFocus` then leaves
 * focus alone and `ScrollToTop` doesn't scroll, and the page does what
 * fits (Browse: focus stays on a category link; a page of the list focuses
 * the list's heading).
 */
export const IN_PAGE_NAVIGATION = { inPage: true } as const;

/**
 * Tells whether a navigation carried `IN_PAGE_NAVIGATION`. Back and
 * Forward bring the entry's state back too, so it holds for them as well.
 *
 * @param state - The location's `state` (`useLocation().state`).
 * @returns `true` when the page handles focus and scroll itself.
 */
export function isInPageNavigation(state: unknown): boolean {
	return (
		typeof state === 'object' &&
		state !== null &&
		'inPage' in state &&
		state.inPage === true
	);
}
