import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { usePageBar } from '@/hooks/usePageBar';

interface PageBarProps {
	children: ReactNode;
}

/**
 * Draws a page's own controls in the header's bar, under the brand row
 * (0.7.1; owner: "the page's choices in a bar under the brand row"): the
 * typing page's kind, search and gear. A portal: the elements are drawn
 * there, but they stay the page's in React, so its state, its context and
 * its events (a click bubbling up to it) work as if they were written in
 * place. The bar shows only while a page fills it, and leaves with the
 * page.
 *
 * @param props.children - The controls.
 * @returns The controls in the bar, or nothing until the bar is drawn.
 */
export function PageBar({ children }: PageBarProps) {
	const { bar } = usePageBar();
	return bar ? createPortal(children, bar) : null;
}

/**
 * The header's bar itself, under the brand row (`Header`): empty, and
 * hidden, until a page fills it with `PageBar`. No line under it (owner,
 * Type 12.5j-2: a line there set the typing page's choices apart from the
 * typing they belong to): the brand row's line is above it, and the bar
 * runs into the page.
 *
 * `data-page-bar` is how index.css knows the header is taller (its
 * clearance, `:has`) and how tests find the bar.
 *
 * @returns The bar's element.
 */
export function PageBarSlot() {
	const { setBar } = usePageBar();
	// py-1.5: the typing page's 36 px row in a 48 px bar
	return <div ref={setBar} data-page-bar="" className="py-1.5 empty:hidden" />;
}
