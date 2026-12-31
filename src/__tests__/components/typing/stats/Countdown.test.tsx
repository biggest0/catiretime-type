import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import Countdown from '@/components/typing/stats/Countdown';
import TimeProgressBar from '@/components/typing/stats/TimeProgressBar';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import type { RunState } from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * A timed run of a short text (plan 12.5g), nothing typed.
 *
 * @param limitMs - Its time limit.
 * @returns The run.
 */
const timedRun = (limitMs = 30_000): RunState =>
	createRun(prepareText([{ text: 'as df jk', breakAfter: 'end' }], 'exact'), {
		errorMode: 'lenient',
		typography: 'exact',
		lineBreaks: 'enter',
		timeLimitMs: limitMs,
	});

/**
 * The run, a key typed, then its time up: finished at its mark.
 *
 * @returns The finished run.
 */
const timeUpRun = (): RunState =>
	applyEvent(applyEvent(timedRun(), { type: 'insert', text: 'a', t: 0 }), {
		type: 'timeUp',
		t: 30_000,
	});

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('Countdown (plan 12.5g)', () => {
	it('shows the whole time before the first key, named for screen readers (owner, 12.5g: 2a)', () => {
		const { container } = renderWithProviders(<Countdown run={timedRun()} />);

		expect(container).toHaveTextContent(`${en.TYPING.TIME_LEFT} 0:30`);
		expect(screen.getByText(en.TYPING.TIME_LEFT)).toHaveClass('sr-only');
		// read when reached, never announced as it counts
		expect(container.querySelector('[aria-live]')).toBeNull();
	});

	it('shows 0:00 once the time is up', () => {
		const { container } = renderWithProviders(<Countdown run={timeUpRun()} />);

		expect(container).toHaveTextContent('0:00');
	});

	it('names it in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<Countdown run={timedRun(120_000)} />
		);

		expect(container).toHaveTextContent(`${fr.TYPING.TIME_LEFT} 2:00`);
	});
});

describe('TimeProgressBar (plan 12.5g)', () => {
	it('fills with the time used, not the text typed: empty before the first key, full at the end', () => {
		const idle = renderWithProviders(<TimeProgressBar run={timedRun()} />);
		expect(idle.container.querySelector('[data-progress]')).toHaveAttribute(
			'data-progress',
			'0'
		);
		idle.unmount();

		const done = renderWithProviders(<TimeProgressBar run={timeUpRun()} />);
		expect(done.container.querySelector('[data-progress]')).toHaveAttribute(
			'data-progress',
			'1'
		);
	});
});
