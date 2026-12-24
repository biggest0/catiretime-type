/**
 * A chart's axes and lines, as numbers (plan 9.3l, D11: charts are inline
 * SVG, no library). Pure: `LineChart` draws what these give.
 *
 * The SVG is 100 × 100 units, stretched to the chart's box, so a point's
 * place is a percentage across and up: no measuring of the page.
 */

/** The most steps an axis is split into: 0, 10, 20, 30, 40, 50. */
export const MAX_STEPS = 5;

/** What a step starts with, times 1, 10, 100…: 1, 2, 2.5 (25, 250), 5. */
const STEP_LEADS = [1, 2, 2.5, 5];

/**
 * The round step an axis counts in: the smallest of 1, 2, 5, 10, 20, 25,
 * 50, 100… that reaches `max` in `MAX_STEPS` steps or fewer. Always whole:
 * a chart shows speeds and counts.
 *
 * @param max - The largest value the axis shows.
 * @returns The step: 10 for 47 (0 to 50 in 5 steps).
 */
export function axisStep(max: number): number {
	// not a number: the loop below would never end
	if (!Number.isFinite(max)) return 1;

	for (let power = 1; ; power *= 10) {
		for (const lead of STEP_LEADS) {
			const step = lead * power;
			if (!Number.isInteger(step)) continue;
			if (Math.ceil(max / step) <= MAX_STEPS) return step;
		}
	}
}

/**
 * The values marked up a chart's side: 0, then each step, up to the first
 * at or above `max`, which is the chart's top.
 *
 * @param max - The largest value drawn.
 * @returns The marks: `[0, 10, 20, 30, 40, 50]` for 47.
 */
export function axisTicks(max: number): number[] {
	const step = axisStep(max);
	// nothing above 0 still gets one step, so the chart has a height
	const steps = Number.isFinite(max) && max > 0 ? Math.ceil(max / step) : 1;
	return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/**
 * The points numbered along a chart's bottom, counted from 1 (the first
 * point): every round step up to the last point. The axis isn't stretched
 * to a round end, as the line runs edge to edge.
 *
 * @param count - How many points.
 * @returns The numbers marked: `[10, 20, 30, 40]` for 45 points.
 */
export function pointTicks(count: number): number[] {
	const step = axisStep(count);
	const ticks: number[] = [];
	for (let point = step; point <= count; point += step) ticks.push(point);
	return ticks;
}

/**
 * Where a point sits across the chart, in percent: the first on the left
 * edge, the last on the right.
 *
 * @param index - The point's index, from 0.
 * @param count - How many points.
 * @returns 0 to 100; 0 for a lone point (rather than 0 ÷ 0).
 */
export function xPosition(index: number, count: number): number {
	return count > 1 ? (index / (count - 1)) * 100 : 0;
}

/**
 * How far up the chart a value sits, in percent.
 *
 * @param value - The value.
 * @param top - The chart's top value (`axisTicks`' last).
 * @returns 0 (the bottom) to 100 (the top).
 */
export function heightPercent(value: number, top: number): number {
	return (value / top) * 100;
}

/**
 * Rounds to two decimals: a 1000-point line stays short on the page, and a
 * hundredth of the chart is far under a pixel.
 *
 * @param value - The number.
 * @returns It, rounded.
 */
function round2(value: number): number {
	return Math.round(value * 100) / 100;
}

/**
 * A line's points for an SVG `<polyline>` in the chart's 100 × 100 units,
 * where y grows downwards: the top value is y 0.
 *
 * @param values - One value per point.
 * @param top - The chart's top value.
 * @returns `x,y` pairs with spaces between: `'0,100 50,50 100,0'` for
 *   `[0, 25, 50]` under a top of 50.
 */
export function linePoints(values: readonly number[], top: number): string {
	return values
		.map((value, i) => {
			const x = round2(xPosition(i, values.length));
			const y = round2(100 - heightPercent(value, top));
			return `${x},${y}`;
		})
		.join(' ');
}
