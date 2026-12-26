/**
 * How a chart's line is drawn (plan 9.3l): the main one solid and thick in
 * the chart's green (9.4a), a second one dashed and thin in the caption
 * grey, so the two differ by more than colour (WCAG 1.4.1).
 */
export type LineLook = 'main' | 'second';

/** One line of a `LineChart`. */
export interface ChartLine {
	/** What the line shows, for the legend ("Speed"). */
	label: string;
	/** One value per point, every line of a chart as long. */
	values: readonly number[];
	/** How it's drawn. */
	look: LineLook;
}
