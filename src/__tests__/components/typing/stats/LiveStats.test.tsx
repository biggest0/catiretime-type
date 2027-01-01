import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import LiveStats from '@/components/typing/stats/LiveStats';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import type { RunState } from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

/** How often the fake timers run a frame, in ms. */
const FRAME_MS = 16;

/**
 * Lets fake time pass one frame at a time, React drawing after each (see
 * `useRunClock.test.ts`).
 *
 * @param ms - How long.
 */
function wait(ms: number) {
	for (let passed = 0; passed < ms; passed += FRAME_MS) {
		act(() => vi.advanceTimersByTime(Math.min(FRAME_MS, ms - passed)));
	}
}

/**
 * A lenient run of "abcdefghij", with keys typed now (the fake clock's
 * time), so the on-screen clock runs from them.
 *
 * @param keys - What's typed.
 * @returns The run.
 */
function runTypedNow(keys: string): RunState {
	const start = createRun(
		prepareText([{ text: 'abcdefghij', breakAfter: 'end' }], 'exact'),
		{ errorMode: 'lenient', typography: 'exact', lineBreaks: 'enter' }
	);
	const t = performance.now();
	return [...keys].reduce<RunState>(
		(run, key) => applyEvent(run, { type: 'insert', text: key, t }),
		start
	);
}

/**
 * A figure as the translation file writes it.
 *
 * @param form - The text, with `{{value}}` in it.
 * @param value - What goes in.
 * @returns The text shown.
 */
function filled(form: string, value: string) {
	return form.replace('{{value}}', value);
}

/**
 * The value shown under a label (the labels are for screen readers).
 *
 * @param label - The label's text.
 * @returns The value's element.
 */
function valueOf(label: string) {
	return screen.getByText(label).nextElementSibling as HTMLElement;
}

describe('LiveStats', () => {
	beforeEach(() => {
		// frames and performance.now() too
		vi.useFakeTimers();
	});

	afterEach(async () => {
		vi.useRealTimers();
		await i18n.changeLanguage('en');
		// after the language reset, which saves 'en' again
		localStorage.clear();
	});

	it('starts with a dash and 0% before the first key', () => {
		renderWithProviders(
			<LiveStats run={runTypedNow('')} showWpm showAccuracy={false} />
		);

		expect(valueOf(en.TYPING.LIVE_SPEED)).toHaveTextContent(
			filled(en.TYPING.WPM, '–')
		);
		expect(valueOf(en.TYPING.LIVE_PROGRESS)).toHaveTextContent('0%');
	});

	it('shows no time while typing: the results do (owner, 9.3j)', () => {
		const { container } = renderWithProviders(
			<LiveStats run={runTypedNow('ab')} showWpm showAccuracy={false} />
		);
		wait(3100);

		expect(container).not.toHaveTextContent(/\d:\d\d/);
	});

	it('works the speed out from the time since the first key, after 2 seconds', () => {
		renderWithProviders(
			<LiveStats run={runTypedNow('ab')} showWpm showAccuracy={false} />
		);

		wait(1500);
		expect(valueOf(en.TYPING.LIVE_SPEED)).toHaveTextContent(
			filled(en.TYPING.WPM, '–')
		);

		// 2 right characters in 3 s: 2 × 60,000 ÷ 15,000 = 8 (a time shows at
		// the first frame past it: wait a little more than 3 s)
		wait(1600);
		expect(valueOf(en.TYPING.LIVE_SPEED)).toHaveTextContent(
			filled(en.TYPING.WPM, '8')
		);
	});

	it('says how far the caret has got, for screen readers only (the bar shows it)', () => {
		renderWithProviders(
			<LiveStats run={runTypedNow('abc')} showWpm showAccuracy={false} />
		);

		expect(valueOf(en.TYPING.LIVE_PROGRESS)).toHaveTextContent('30%');
		// the label and the figure together: the owner, 9.3i, a bar instead
		expect(valueOf(en.TYPING.LIVE_PROGRESS).parentElement).toHaveClass(
			'sr-only'
		);
	});

	it('says it in French, the percentage written the French way', async () => {
		await act(() => i18n.changeLanguage('fr'));
		renderWithProviders(
			<LiveStats run={runTypedNow('abc')} showWpm showAccuracy={false} />
		);

		expect(valueOf(fr.TYPING.LIVE_PROGRESS).textContent).toBe(
			new Intl.NumberFormat('fr', { style: 'percent' }).format(0.3)
		);
		expect(valueOf(fr.TYPING.LIVE_SPEED)).toHaveTextContent(
			filled(fr.TYPING.WPM, '–')
		);
	});

	it('shows the accuracy when asked: a dash before the first key (plan 10e)', () => {
		renderWithProviders(
			<LiveStats run={runTypedNow('')} showWpm showAccuracy />
		);

		expect(valueOf(en.TYPING.LIVE_ACCURACY)).toHaveTextContent(
			filled(en.TYPING.ACCURACY_VALUE, '–')
		);
	});

	it('counts the accuracy from the keys typed, whole and rounded down (plan 10e)', () => {
		// a right, x wrong, c right: 2 of 3, 66.67
		renderWithProviders(
			<LiveStats run={runTypedNow('axc')} showWpm showAccuracy />
		);

		expect(valueOf(en.TYPING.LIVE_ACCURACY)).toHaveTextContent(
			filled(en.TYPING.ACCURACY_VALUE, '66%')
		);
	});

	it('writes the accuracy the French way', async () => {
		await act(() => i18n.changeLanguage('fr'));
		// the speed hidden: no dot before the figure
		renderWithProviders(
			<LiveStats run={runTypedNow('ax')} showWpm={false} showAccuracy />
		);

		expect(valueOf(fr.TYPING.LIVE_ACCURACY).textContent).toBe(
			filled(
				fr.TYPING.ACCURACY_VALUE,
				new Intl.NumberFormat('fr', { style: 'percent' }).format(0.5)
			)
		);
	});

	it('leaves the accuracy out unless asked (off by default)', () => {
		renderWithProviders(
			<LiveStats run={runTypedNow('ab')} showWpm showAccuracy={false} />
		);

		expect(screen.queryByText(en.TYPING.LIVE_ACCURACY)).toBeNull();
	});

	it('leaves the speed out when hidden, and its clock stops (plan 10e)', () => {
		const { container } = renderWithProviders(
			<LiveStats run={runTypedNow('ab')} showWpm={false} showAccuracy />
		);

		expect(screen.queryByText(en.TYPING.LIVE_SPEED)).toBeNull();
		// no frame loop runs for a figure that isn't shown
		expect(vi.getTimerCount()).toBe(0);
		// the progress is still there for screen readers
		expect(valueOf(en.TYPING.LIVE_PROGRESS)).toHaveTextContent('20%');
		expect(container).not.toHaveTextContent('·');
	});

	it('puts a dot between the speed and the accuracy, hidden from screen readers', () => {
		const { container } = renderWithProviders(
			<LiveStats run={runTypedNow('ab')} showWpm showAccuracy />
		);

		const dot = [...container.querySelectorAll('[aria-hidden="true"]')].find(
			(element) => element.textContent?.includes('·')
		);
		expect(dot).toBeDefined();
	});

	it('names each figure for screen readers, without announcing every change', () => {
		const { container } = renderWithProviders(
			<LiveStats run={runTypedNow('')} showWpm showAccuracy={false} />
		);

		for (const label of [en.TYPING.LIVE_SPEED, en.TYPING.LIVE_PROGRESS]) {
			// hidden itself, or with its figure (the progress)
			expect(screen.getByText(label).closest('.sr-only')).not.toBeNull();
		}
		expect(container.querySelector('[aria-live]')).toBeNull();
	});
});

describe('LiveStats, a timed test (plan 12.5g)', () => {
	it("tells screen readers no share of the text: a timed test's text grows, the time left is the countdown's", () => {
		const timed = {
			...runTypedNow('abc'),
			options: {
				errorMode: 'lenient' as const,
				typography: 'exact' as const,
				lineBreaks: 'enter' as const,
				timeLimitMs: 30_000,
			},
		};
		renderWithProviders(<LiveStats run={timed} showWpm showAccuracy={false} />);

		expect(screen.queryByText(en.TYPING.LIVE_PROGRESS)).not.toBeInTheDocument();
	});
});
