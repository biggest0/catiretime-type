import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import ResultsPanel from '@/components/typing/stats/ResultsPanel';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import type { RunMetrics, RunState } from '@/types/typingTypes';
import { axisTicks, linePoints } from '@/utils/charts/chartScale';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { runMetrics } from '@/utils/typing/metrics';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * The metrics of a lenient run, one key a second unless told otherwise.
 *
 * @param text - The text.
 * @param keys - What's typed, one key each, to the end.
 * @param times - Each key's time in ms (one a second by default).
 * @returns The finished run's metrics.
 */
function metricsOf(
	text: string,
	keys: string[],
	times = keys.map((_, i) => i * 1000)
): RunMetrics {
	const run = keys.reduce<RunState>(
		(state, key, i) =>
			applyEvent(state, { type: 'insert', text: key, t: times[i] }),
		createRun(prepareText([{ text, breakAfter: 'end' }], 'exact'), {
			errorMode: 'lenient',
			typography: 'exact',
			lineBreaks: 'enter',
		})
	);
	return runMetrics(run)!;
}

/** "ab cd" with b typed wrong: 4 right of 5, in 4 seconds. */
const ONE_MISTAKE = () => metricsOf('ab cd', ['a', 'x', ' ', 'c', 'd']);

/**
 * The value shown with a label.
 *
 * @param label - The label's text.
 * @returns The value's element.
 */
function valueOf(label: string) {
	// the label's term: the chart's legend names "Speed" too
	return screen.getByText(label, { selector: 'dt' })
		.nextElementSibling as HTMLElement;
}

/**
 * A count as the translation file writes it.
 *
 * @param form - The text, with `{{count, number}}` or `{{value}}` in it.
 * @param value - What goes in.
 * @returns The text shown.
 */
function filled(form: string, value: string) {
	return form.replace(/\{\{(count, number|value)\}\}/, value);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('ResultsPanel', () => {
	it('shows the speed and the accuracy first', () => {
		// 4 right characters in 4 s: 4 × 60,000 ÷ 20,000 = 12; 4 of 5 keys
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		expect(valueOf(en.TYPING.RESULT_SPEED)).toHaveTextContent(
			filled(en.TYPING.WPM, '12')
		);
		expect(valueOf(en.TYPING.RESULT_ACCURACY)).toHaveTextContent('80%');
	});

	it('keeps the chart under the speed and accuracy in the page, beside the figures from tablet width (owner, 9.3l: 3a; 12.5j-5)', () => {
		const { container } = renderWithProviders(
			<ResultsPanel metrics={ONE_MISTAKE()} />
		);

		// the page's order, a screen reader's and a phone's: the two main
		// figures, the chart, then the details
		const chart = screen.getByRole('img', { name: en.TYPING.CHART_LABEL });
		const follows = (a: Element, b: Element) =>
			a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
		expect(follows(valueOf(en.TYPING.RESULT_ACCURACY), chart)).toBeTruthy();
		expect(follows(chart, valueOf(en.TYPING.RESULT_RAW))).toBeTruthy();
		// from md a grid: the figures in the first column, the chart in the
		// second (e2e measures it)
		expect(container.querySelector('section')).toHaveClass(
			'md:grid-cols-[2fr_3fr]'
		);
		expect(chart).toHaveClass('md:col-start-2', 'md:row-span-5');
	});

	it('shows the raw speed, the consistency and the time', () => {
		const metrics = ONE_MISTAKE();
		renderWithProviders(<ResultsPanel metrics={metrics} />);

		// every key counts: 5 × 60,000 ÷ 20,000 = 15
		expect(valueOf(en.TYPING.RESULT_RAW)).toHaveTextContent(
			filled(en.TYPING.WPM, '15')
		);
		expect(valueOf(en.TYPING.RESULT_CONSISTENCY)).toHaveTextContent(
			`${Math.floor(metrics.consistency)}%`
		);
		expect(valueOf(en.TYPING.RESULT_TIME)).toHaveTextContent('0:04');
	});

	it('counts the characters by how they ended', () => {
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		const characters = valueOf(en.TYPING.RESULT_CHARACTERS);
		expect(characters).toHaveTextContent(
			filled(en.TYPING.CHARS_CORRECT_other, '4')
		);
		expect(characters).toHaveTextContent(
			filled(en.TYPING.CHARS_CORRECTED_other, '0')
		);
		expect(characters).toHaveTextContent(
			filled(en.TYPING.CHARS_INCORRECT_one, '1')
		);
	});

	it('lists the missed characters and the slowest words', () => {
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		expect(valueOf(en.TYPING.RESULT_MISSED)).toHaveTextContent('b 1');
		// a dot between words, as a word keeps its own comma
		expect(valueOf(en.TYPING.RESULT_SLOWEST).textContent).toMatch(
			/^(ab|cd) \u00b7 (ab|cd)$/
		);
	});

	it('draws the speed and the raw speed, second by second', () => {
		// 4 seconds: 4 points a line
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		const chart = screen.getByRole('img', { name: en.TYPING.CHART_LABEL });
		expect(chart).toHaveTextContent(en.TYPING.RESULT_SPEED);
		expect(chart).toHaveTextContent(en.TYPING.RESULT_RAW);
		const lines = chart.querySelectorAll('polyline');
		expect(lines).toHaveLength(2);
		for (const line of lines) {
			expect(line.getAttribute('points')?.split(' ')).toHaveLength(4);
		}
	});

	it('draws the speed as the main line, the raw speed as the second', () => {
		// three keys in the first second, then one a second: the two lines
		// differ (net 48, 30, 24; raw 36, 12, 12)
		const metrics = metricsOf(
			'abcdef',
			['a', 'b', 'c', 'd', 'e', 'f'],
			[0, 300, 600, 900, 2000, 3000]
		);
		const { net, raw } = metrics.wpmSeries;
		renderWithProviders(<ResultsPanel metrics={metrics} />);

		const top = axisTicks(Math.max(...net, ...raw)).at(-1)!;
		const chart = screen.getByRole('img', { name: en.TYPING.CHART_LABEL });
		const [main, second] = chart.querySelectorAll('polyline');
		expect(main).toHaveAttribute('points', linePoints(net, top));
		expect(second).toHaveAttribute('points', linePoints(raw, top));
		expect(main).toHaveClass('stroke-chart-main');
		expect(second).toHaveClass('stroke-chart-second');
		// the two differ here, or this would prove nothing
		expect(linePoints(net, top)).not.toBe(linePoints(raw, top));
	});

	it('draws no chart for a one-second run: one point makes no line', () => {
		renderWithProviders(<ResultsPanel metrics={metricsOf('ab', ['a', 'b'])} />);

		expect(
			screen.queryByRole('img', { name: en.TYPING.CHART_LABEL })
		).toBeNull();
	});

	it('names a missed space or line break, for screen readers too', () => {
		renderWithProviders(
			<ResultsPanel metrics={metricsOf('a b', ['a', 'x', 'b'])} />
		);

		const missed = valueOf(en.TYPING.RESULT_MISSED);
		expect(missed).toHaveTextContent(en.TYPING.KEY_SPACE);
		expect(screen.getByText(en.TYPING.KEY_SPACE)).toHaveClass('sr-only');
	});

	it('leaves the missed characters out of a run without a mistake', () => {
		renderWithProviders(<ResultsPanel metrics={metricsOf('ab', ['a', 'b'])} />);

		expect(valueOf(en.TYPING.RESULT_ACCURACY)).toHaveTextContent('100%');
		expect(screen.queryByText(en.TYPING.RESULT_MISSED)).toBeNull();
	});

	it('says a run too short to measure is too short', () => {
		renderWithProviders(<ResultsPanel metrics={null} />);

		expect(screen.getByText(en.TYPING.TOO_SHORT)).toBeInTheDocument();
		expect(screen.queryByText(en.TYPING.RESULT_SPEED)).toBeNull();
	});

	it('says it in French, the percentages written the French way', async () => {
		await i18n.changeLanguage('fr');
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		expect(valueOf(fr.TYPING.RESULT_ACCURACY).textContent).toBe(
			new Intl.NumberFormat('fr', { style: 'percent' }).format(0.8)
		);
		expect(valueOf(fr.TYPING.RESULT_SPEED)).toHaveTextContent(
			filled(fr.TYPING.WPM, '12')
		);
	});

	it('is a section named for screen readers', () => {
		renderWithProviders(<ResultsPanel metrics={ONE_MISTAKE()} />);

		expect(
			screen.getByRole('region', { name: en.TYPING.RESULTS })
		).toBeInTheDocument();
	});
});
