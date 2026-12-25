import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import Caret from '@/components/typing/surface/Caret';
import type { CaretPosition } from '@/hooks/useCaretPosition';
import type { CaretStyle } from '@/types/localStorageTypes';

/** The character to type: 14 px wide, 28 tall, on line 1. */
const AT: CaretPosition = { left: 30, top: 39, width: 14, height: 28, line: 1 };

/**
 * Renders a caret and gives its element.
 *
 * @param style - Its look.
 * @param smooth - Whether it slides.
 * @returns The caret's span.
 */
function renderCaret(style: CaretStyle = 'line', smooth = true) {
	const { container } = renderWithProviders(
		<Caret position={AT} caretStyle={style} smooth={smooth} />
	);
	return container.firstElementChild as HTMLElement;
}

describe('Caret', () => {
	it('stands before the character as a line, as tall as it', () => {
		const caret = renderCaret('line');

		expect(caret.style.transform).toBe('translate(30px, 39px)');
		expect(caret.style.height).toBe('28px');
		expect(caret).toHaveClass('absolute', 'w-0.5', 'bg-typing-caret');
	});

	it('lies under the character as an underline, as wide as it (plan 10d)', () => {
		const caret = renderCaret('underline');

		// its 2 px at the character's bottom: 39 + 28 − 2
		expect(caret.style.transform).toBe('translate(30px, 65px)');
		expect(caret.style.width).toBe('14px');
		expect(caret.style.height).toBe('2px');
		expect(caret).toHaveClass('bg-typing-caret');
	});

	it('draws a box around the character as a block, nothing over it (owner, 10d: 1b)', () => {
		const caret = renderCaret('block');

		expect(caret.style.transform).toBe('translate(30px, 39px)');
		expect(caret.style.width).toBe('14px');
		expect(caret.style.height).toBe('28px');
		// an outline, not a fill: the character stays as it is
		expect(caret).toHaveClass('outline-2', 'outline-typing-caret');
		expect(caret).not.toHaveClass('bg-typing-caret');
	});

	it('draws nothing without a position', () => {
		const { container } = renderWithProviders(
			<Caret position={null} caretStyle="line" smooth />
		);

		expect(container).toBeEmptyDOMElement();
	});

	it('slides when smooth, except under reduced motion', () => {
		expect(renderCaret('line', true)).toHaveClass(
			'transition-[transform,width]',
			'motion-reduce:transition-none'
		);
	});

	it('jumps when not smooth (plan 10d)', () => {
		expect(renderCaret('line', false).className).not.toMatch(/transition/);
	});

	it.each([
		['line', 'forced-colors:bg-[CanvasText]'],
		['underline', 'forced-colors:bg-[CanvasText]'],
		['block', 'forced-colors:outline-[CanvasText]'],
	] as const)('shows as a %s in forced colours', (style, forced) => {
		expect(renderCaret(style)).toHaveClass(forced);
	});
});
