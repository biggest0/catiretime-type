import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { LineChart } from '@/components/common/charts/LineChart';
import i18n from '@/i18n/config';
import type { ChartLine } from '@/types/chartTypes';

/** The chart's name for screen readers, in these tests. */
const NAME = 'Speed by second';

/**
 * Renders a chart of two lines, a main one and a second one.
 *
 * @param main - The main line's values.
 * @param second - The second line's values (the main's when left out).
 * @returns What `renderWithProviders` gives.
 */
function renderChart(main: number[], second: number[] = main) {
	const lines: ChartLine[] = [
		{ label: 'Speed', values: main, look: 'main' },
		{ label: 'Raw speed', values: second, look: 'second' },
	];
	return renderWithProviders(
		<LineChart
			label={NAME}
			lines={lines}
			yUnit="wpm"
			xUnit="seconds"
			className="mt-6"
		/>
	);
}

/**
 * The numbers along one axis, in order.
 *
 * @param container - The rendered chart's container.
 * @param axis - `y` (up the side) or `x` (along the bottom).
 * @returns Each number's text.
 */
function ticksOf(container: HTMLElement, axis: 'x' | 'y') {
	return [
		...container.querySelectorAll(`[data-axis="${axis}"] [data-tick]`),
	].map((tick) => tick.textContent);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('LineChart', () => {
	it("takes its plot's height from plotClassName, over its own (12.5j-5: the results' shorter chart)", () => {
		const lines: ChartLine[] = [
			{ label: 'Speed', values: [40, 50], look: 'main' },
		];
		const { container } = renderWithProviders(
			<LineChart
				label={NAME}
				lines={lines}
				yUnit="wpm"
				xUnit="seconds"
				plotClassName="md:h-32"
			/>
		);

		// the plot: the box the lines' SVG fills
		const plot = container.querySelector('svg.size-full')!.parentElement!;
		expect(plot).toHaveClass('h-40', 'sm:h-48', 'md:h-32');
	});

	it('is one image, named for screen readers', () => {
		renderChart([10, 20]);

		expect(screen.getByRole('img', { name: NAME })).toHaveClass('mt-6');
	});

	it('holds no other image: its SVGs are hidden from screen readers', () => {
		const { container } = renderChart([10, 20]);

		// Testing Library gives an <svg> no role, so it can't see one;
		// Playwright reads each as an image (measured: e2e/typing.spec.ts)
		expect(container.querySelectorAll('svg')).toHaveLength(3);
		expect(
			container.querySelectorAll('svg:not([aria-hidden="true"])')
		).toHaveLength(0);
	});

	it('draws nothing with fewer than two points: one makes no line', () => {
		renderChart([40]);

		expect(screen.queryByRole('img')).toBeNull();
	});

	it('draws each line through its points, from the left edge to the right', () => {
		const { container } = renderChart([0, 25, 50], [50, 0, 25]);

		const [main, second] = container.querySelectorAll('polyline');
		expect(main).toHaveAttribute('points', '0,100 50,50 100,0');
		expect(second).toHaveAttribute('points', '0,0 50,100 100,50');
	});

	it('tells the lines apart by more than colour: the second is dashed', () => {
		const { container } = renderChart([0, 50]);

		const [main, second] = container.querySelectorAll('polyline');
		expect(main.getAttribute('class')).not.toMatch(/stroke-dasharray/);
		expect(second.getAttribute('class')).toMatch(/stroke-dasharray/);
	});

	it('draws both lines in the visitor’s text colour in forced colours', () => {
		const { container } = renderChart([0, 50]);

		// measured: forced colours leave an SVG's strokes as written
		const lines = container.querySelectorAll('polyline');
		expect(lines).toHaveLength(2);
		for (const line of lines) {
			expect(line).toHaveClass('forced-colors:stroke-[CanvasText]');
		}
	});

	it('marks the side in round steps, from 0 to just above the largest value', () => {
		const { container } = renderChart([12, 47], [30, 41]);

		expect(ticksOf(container, 'y')).toEqual([
			'0',
			'10',
			'20',
			'30',
			'40',
			'50',
		]);
		// a grid line for each
		expect(container.querySelectorAll('line[data-grid]')).toHaveLength(6);
	});

	it('numbers the points along the bottom, from 1', () => {
		const { container } = renderChart(Array.from({ length: 45 }, () => 40));

		expect(ticksOf(container, 'x')).toEqual(['10', '20', '30', '40']);
	});

	it('shows the units and a legend naming each line', () => {
		renderChart([10, 20]);

		for (const text of ['wpm', 'seconds', 'Speed', 'Raw speed']) {
			expect(screen.getByText(text)).toBeInTheDocument();
		}
	});

	it('writes its numbers in the page’s language', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderChart([0, 1200]);

		// 1,200 in steps of 250: the top is 1,250
		expect(ticksOf(container, 'y').at(-1)).toBe(
			new Intl.NumberFormat('fr').format(1250)
		);
	});
});
