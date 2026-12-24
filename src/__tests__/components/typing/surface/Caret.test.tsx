import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import Caret from '@/components/typing/surface/Caret';

describe('Caret', () => {
	it('stands at its position, as tall as the character', () => {
		const { container } = renderWithProviders(
			<Caret position={{ left: 30, top: 39, height: 28, line: 1 }} />
		);
		const caret = container.firstElementChild as HTMLElement;

		expect(caret.style.transform).toBe('translate(30px, 39px)');
		expect(caret.style.height).toBe('28px');
		expect(caret).toHaveClass('absolute', 'bg-typing-caret');
	});

	it('draws nothing without a position', () => {
		const { container } = renderWithProviders(<Caret position={null} />);

		expect(container).toBeEmptyDOMElement();
	});

	it('slides, except under reduced motion, and shows in forced colours', () => {
		const { container } = renderWithProviders(
			<Caret position={{ left: 0, top: 0, height: 28, line: 0 }} />
		);

		expect(container.firstElementChild).toHaveClass(
			'transition-transform',
			'motion-reduce:transition-none',
			'forced-colors:bg-[CanvasText]'
		);
	});
});
