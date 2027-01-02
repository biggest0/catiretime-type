import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubLayout } from '@/__tests__/helpers/layoutStubs';
import { roomLeft } from '@/utils/layout/rowRoom';

/**
 * Builds a row: 10 px of padding each side, 8 px between items, and its
 * children, each with a `data-width` the layout stub gives it.
 *
 * @param widths - Each child's width (0: not shown).
 * @returns The row and its children.
 */
function row(widths: number[]) {
	const element = document.createElement('div');
	element.style.paddingLeft = '10px';
	element.style.paddingRight = '10px';
	element.style.columnGap = '8px';
	element.dataset.width = '300';
	const children = widths.map((width) => {
		const child = document.createElement('div');
		child.dataset.width = String(width);
		element.append(child);
		return child;
	});
	document.body.append(element);
	return { element, children };
}

afterEach(() => {
	vi.restoreAllMocks();
	document.body.innerHTML = '';
});

describe('roomLeft (12.13a: the room a toolbar row leaves an item)', () => {
	it('gives the row less its padding, the other items shown and a gap before each', () => {
		stubLayout((element) => ({
			left: 0,
			top: 0,
			width: Number(element.dataset.width ?? 0),
			height: 36,
		}));
		const { element, children } = row([50, 0, 80, 40]);

		// 300 - 20 of padding - (50 + 8) - (40 + 8); the hidden one, none
		expect(roomLeft(element, children[2])).toBe(174);
	});

	it('leaves out the item given wherever it is inside a child, and counts every child for an item outside the row', () => {
		stubLayout((element) => ({
			left: 0,
			top: 0,
			width: Number(element.dataset.width ?? 0),
			height: 36,
		}));
		const { element, children } = row([50, 80]);
		const inner = document.createElement('span');
		children[1].append(inner);

		expect(roomLeft(element, inner)).toBe(300 - 20 - 58);
		expect(roomLeft(element, document.createElement('div'))).toBe(
			300 - 20 - 58 - 88
		);
	});

	it("leaves out the items beside it inside its own child too, with that child's gap (12.13c: a drill's three boxes in one slot)", () => {
		stubLayout((element) => ({
			left: 0,
			top: 0,
			width: Number(element.dataset.width ?? 0),
			height: 36,
		}));
		const { element, children } = row([50, 200]);
		const slot = children[1];
		slot.style.columnGap = '4px';
		const boxes = [60, 80, 40].map((width) => {
			const box = document.createElement('div');
			box.dataset.width = String(width);
			slot.append(box);
			return box;
		});

		// the middle one: 300 - 20 of padding - (50 + 8) in the row - (60 + 4)
		// - (40 + 4) in the slot
		expect(roomLeft(element, boxes[1])).toBe(300 - 20 - 58 - 64 - 44);
	});
});
