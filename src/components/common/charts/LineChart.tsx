import { useLanguage } from '@/hooks/useLanguage';
import { cn } from '@/lib/utils';
import type { ChartLine, LineLook } from '@/types/chartTypes';
import {
	axisTicks,
	heightPercent,
	linePoints,
	pointTicks,
	xPosition,
} from '@/utils/charts/chartScale';

/**
 * Each look's stroke (D11: colours from tokens only). The second line is
 * dashed so the two differ by more than colour (WCAG 1.4.1), which also
 * keeps them apart in forced colours, where both take the visitor's text
 * colour: measured (9.3l), forced colours leave an SVG's strokes as
 * written, so a green or grey line could vanish into their background.
 */
const LOOK_CLASSES: Record<LineLook, string> = {
	main: 'stroke-chart-main stroke-2 forced-colors:stroke-[CanvasText]',
	second:
		'stroke-chart-second stroke-1 [stroke-dasharray:4_3] forced-colors:stroke-[CanvasText]',
};

interface LineSampleProps {
	/** The look to show. */
	look: LineLook;
}

/**
 * A short piece of a line, for the legend.
 *
 * @param props - The look.
 * @returns The sample.
 */
function LineSample({ look }: LineSampleProps) {
	return (
		<svg
			aria-hidden="true"
			className="h-2 w-6 overflow-visible"
			viewBox="0 0 24 8"
		>
			<line x1="0" x2="24" y1="4" y2="4" className={LOOK_CLASSES[look]} />
		</svg>
	);
}

interface LineChartProps {
	/** The chart's name: screen readers hear it as one image. */
	label: string;
	/** The lines, drawn in this order (the last on top). */
	lines: readonly ChartLine[];
	/** The unit of the values, above the side's numbers ("wpm"). */
	yUnit: string;
	/** What the points are, under their numbers ("seconds"). */
	xUnit: string;
	/** Classes for where it goes (a margin), merged last. */
	className?: string;
	/**
	 * Classes for the plot's height, after its own (`h-40 sm:h-48`): the
	 * results' shorter one from tablet width, `md:h-32` (12.5j-5).
	 */
	plotClassName?: string;
}

/**
 * A line chart (plan 9.3l, D11): inline SVG, no library. Up the side, round
 * steps from 0 to just above the largest value (`axisTicks`), each with a
 * grid line; along the bottom, the points numbered from 1 (`pointTicks`),
 * the first on the left edge and the last on the right; above, the unit and
 * a legend. Nothing with fewer than two points: one makes no line.
 *
 * The SVG is 100 × 100 units stretched to its box
 * (`preserveAspectRatio="none"`), its strokes kept their width by
 * `vector-effect="non-scaling-stroke"` (dashes too: measured in all three
 * browsers at 375 and 1280 px); the numbers are HTML beside it, placed by
 * percentage, so they don't stretch, and are written in the page's language.
 *
 * Screen readers hear one image with its `label` (`role="img"`: what's
 * inside isn't read): the figures it draws are written out beside it. Its
 * SVGs are `aria-hidden`: Playwright read each as another image inside it
 * (measured, 9.3l), and a screen reader may too.
 *
 * @param props - The name, the lines, the units, a class, and the plot's
 *   height.
 * @returns The chart, or nothing.
 */
export function LineChart({
	label,
	lines,
	yUnit,
	xUnit,
	className,
	plotClassName,
}: LineChartProps) {
	const language = useLanguage();
	const count = Math.max(0, ...lines.map(({ values }) => values.length));
	if (count < 2) return null;

	const ticks = axisTicks(Math.max(...lines.flatMap(({ values }) => values)));
	const top = ticks[ticks.length - 1];
	const number = new Intl.NumberFormat(language);

	return (
		<div
			role="img"
			aria-label={label}
			className={cn('text-xs text-muted-foreground tabular-nums', className)}
		>
			{/* the unit over the side's numbers (mb-3: the top number rises
			    half its height above the grid); the legend on the right */}
			<div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
				<span>{yUnit}</span>
				<span className="flex flex-wrap gap-x-4">
					{lines.map(({ label: lineLabel, look }) => (
						<span key={lineLabel} className="flex items-center gap-1.5">
							<LineSample look={look} />
							{lineLabel}
						</span>
					))}
				</span>
			</div>
			<div className="grid grid-cols-[auto_1fr] gap-x-2">
				{/* the side's numbers, each centred on its grid line; the
				    hidden top number gives the column its width */}
				<div data-axis="y" className="relative">
					<span className="invisible">{number.format(top)}</span>
					{ticks.map((tick) => (
						<span
							key={tick}
							data-tick
							className="absolute right-0 translate-y-1/2"
							style={{ bottom: `${heightPercent(tick, top)}%` }}
						>
							{number.format(tick)}
						</span>
					))}
				</div>
				<div className={cn('relative h-40 sm:h-48', plotClassName)}>
					{/* overflow-visible: a line on the top or bottom edge keeps
					    its whole stroke */}
					<svg
						aria-hidden="true"
						className="absolute inset-0 size-full overflow-visible"
						viewBox="0 0 100 100"
						preserveAspectRatio="none"
					>
						{ticks.map((tick) => {
							const y = 100 - heightPercent(tick, top);
							return (
								<line
									key={tick}
									data-grid
									x1="0"
									x2="100"
									y1={y}
									y2={y}
									vectorEffect="non-scaling-stroke"
									className="stroke-chart-grid stroke-1 forced-colors:stroke-[GrayText]"
								/>
							);
						})}
						{lines.map(({ label: lineLabel, values, look }) => (
							<polyline
								key={lineLabel}
								points={linePoints(values, top)}
								vectorEffect="non-scaling-stroke"
								className={cn('fill-none', LOOK_CLASSES[look])}
							/>
						))}
					</svg>
				</div>
				{/* the points' numbers, each under its point */}
				<div />
				<div data-axis="x" className="relative mt-1 h-lh">
					{pointTicks(count).map((point) => (
						<span
							key={point}
							data-tick
							className="absolute -translate-x-1/2"
							style={{ left: `${xPosition(point - 1, count)}%` }}
						>
							{number.format(point)}
						</span>
					))}
				</div>
				<div />
				<div className="mt-1 text-center">{xUnit}</div>
			</div>
		</div>
	);
}
