import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import ProgressBar from '@/components/typing/stats/ProgressBar';

/**
 * Renders the bar and gives its parts.
 *
 * @param fraction - How far the run has got.
 * @returns The track and its fill.
 */
function renderBar(fraction: number) {
	const { container } = renderWithProviders(
		<ProgressBar fraction={fraction} />
	);
	const track = container.firstElementChild as HTMLElement;
	return { track, fill: track.firstElementChild as HTMLElement };
}

describe('ProgressBar', () => {
	it.each([
		[0, 'scaleX(0)'],
		[0.4, 'scaleX(0.4)'],
		[1, 'scaleX(1)'],
	])('fills %s of its width', (fraction, transform) => {
		const { fill } = renderBar(fraction);

		expect(fill.style.transform).toBe(transform);
		expect(fill).toHaveClass('origin-left');
	});

	it('is a drawing only: screen readers get the progress in words', () => {
		const { track } = renderBar(0.5);

		expect(track).toHaveAttribute('aria-hidden', 'true');
		expect(track.dataset.progress).toBe('0.5');
	});

	it('slides, except under reduced motion, and shows in forced colours', () => {
		const { track, fill } = renderBar(0.5);

		expect(fill).toHaveClass(
			'bg-typing-progress',
			'transition-transform',
			'motion-reduce:transition-none',
			'forced-colors:bg-[CanvasText]'
		);
		expect(track).toHaveClass(
			'bg-typing-progress-track',
			'forced-colors:border'
		);
	});
});
