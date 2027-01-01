/**
 * The width a flex row leaves for one item (12.13a: the typing toolbar's
 * choices, where they fit): the row's width less its padding, and less each
 * other item shown (hidden ones measure 0) with the row's gap before it. An
 * item outside the row (the choices on their line under it) is left as much
 * as the row's items leave any item.
 *
 * Measure items at their own width: one that shrinks to fit (`min-w-0`)
 * gives less than it needs, and so more room than there is.
 *
 * @param row - The row, a flex container.
 * @param item - The item the room is for, or an element inside it.
 * @returns The room in pixels: negative where the row's items overflow it.
 */
export function roomLeft(row: HTMLElement, item: Element): number {
	const style = getComputedStyle(row);
	const gap = parseFloat(style.columnGap) || 0;
	let room =
		row.getBoundingClientRect().width -
		(parseFloat(style.paddingLeft) || 0) -
		(parseFloat(style.paddingRight) || 0);
	for (const child of row.children) {
		// the item itself, or the one of the row's items holding it
		if (child.contains(item)) continue;
		const { width } = child.getBoundingClientRect();
		if (width > 0) room -= width + gap;
	}
	return room;
}
