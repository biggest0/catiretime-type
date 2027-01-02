/**
 * The width a flex row leaves for one item (12.13a: the typing toolbar's
 * choices, where they fit): the row's width less its padding, and less each
 * other item shown (hidden ones measure 0) with the row's gap before it. An
 * item inside one of the row's items is left less the items beside it
 * there too, each with that item's gap (12.13c: a drill's three boxes in
 * one slot, the one opened counting the other two). An item outside the
 * row (the choices on their line under it) is left as much as the row's
 * items leave any item.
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
	let room =
		row.getBoundingClientRect().width -
		(parseFloat(style.paddingLeft) || 0) -
		(parseFloat(style.paddingRight) || 0);
	// outside the row: every one of its items takes its room
	if (!row.contains(item)) return room - takenBeside(row, null);
	// from the item up to the row, the items beside it at each level
	let node: Element = item;
	while (node !== row && node.parentElement) {
		const parent: HTMLElement = node.parentElement;
		room -= takenBeside(parent, node);
		node = parent;
	}
	return room;
}

/**
 * The room a container's children take beside one of them: each shown,
 * with the container's gap before it.
 *
 * @param container - The container.
 * @param except - The child to leave out, or `null` for none.
 * @returns The pixels taken.
 */
function takenBeside(container: HTMLElement, except: Element | null) {
	const gap = parseFloat(getComputedStyle(container).columnGap) || 0;
	let taken = 0;
	for (const child of container.children) {
		if (child === except) continue;
		const { width } = child.getBoundingClientRect();
		if (width > 0) taken += width + gap;
	}
	return taken;
}
