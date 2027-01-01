import {
	act,
	cleanup,
	fireEvent,
	screen,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	removeFontSet,
	stubFontSet,
	stubResizeObserver,
} from '@/__tests__/helpers/layoutStubs';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingPractice from '@/components/typing/TypingPractice';
import en from '@/i18n/en/common.json';
import type { TypingDisplay } from '@/types/localStorageTypes';
import type { RunOptions, RunState, TextSegment } from '@/types/typingTypes';
import { extendRun } from '@/utils/typing/engine';

/** "é" first, so a composition can type it. */
const TEXT: TextSegment[] = [{ text: 'éa bc', breakAfter: 'end' }];

const OPTIONS: RunOptions = {
	errorMode: 'lenient',
	typography: 'exact',
	lineBreaks: 'enter',
};

/** The display settings' defaults (plan 10d). */
const DISPLAY: TypingDisplay = {
	caretStyle: 'line',
	smoothCaret: true,
	showLiveWpm: true,
	showLiveAccuracy: false,
	visibleLines: 3,
	fontSize: 'md',
	font: 'style',
};

/**
 * Renders a run of `TEXT` and gives its parts.
 *
 * @param next - What Next goes to (plan 11e), if anything.
 * @param newText - Where New Text goes (0.7.1), if anywhere.
 * @returns The typing field, a character by index, and Testing Library's
 *   result.
 */
function renderPractice(
	next?: ComponentProps<typeof TypingPractice>['next'],
	newText?: ComponentProps<typeof TypingPractice>['newText']
) {
	const result = renderWithProviders(
		<TypingPractice
			segments={TEXT}
			options={OPTIONS}
			display={DISPLAY}
			next={next}
			newText={newText}
		/>
	);
	const field = screen.getByRole<HTMLTextAreaElement>('textbox', {
		name: en.TYPING.INPUT_LABEL,
	});
	/**
	 * One character of the text.
	 *
	 * @param index - Which character.
	 * @returns Its span.
	 */
	const char = (index: number) =>
		result.container.querySelector<HTMLElement>(`[data-index="${index}"]`)!;
	return { field, char, ...result };
}

/**
 * Types through the field as a browser does: a `beforeinput` event.
 *
 * @param field - The typing field.
 * @param inputType - What the input does (`insertText`, …).
 * @param data - The text it carries.
 * @param t - When it happened, in ms (the event's `timeStamp`, which the
 *   engine reads); jsdom's own otherwise, all within a millisecond or so.
 */
function type(
	field: HTMLElement,
	inputType: string,
	data: string | null,
	t?: number
) {
	const event = new InputEvent('beforeinput', {
		inputType,
		data,
		bubbles: true,
		cancelable: true,
	});
	if (t !== undefined) Object.defineProperty(event, 'timeStamp', { value: t });
	fireEvent(field, event);
}

/**
 * Types the whole of `TEXT` ("éa bc") right, one key a second, so the run
 * lasts long enough to measure (4 s).
 *
 * @param field - The typing field.
 */
function typeAllRight(field: HTMLElement) {
	['é', 'a', ' ', 'b', 'c'].forEach((key, i) =>
		type(field, 'insertText', key, i * 1000)
	);
}

/**
 * Waits for the results (their file loads after the first key).
 *
 * @returns The results' section.
 */
function findResults() {
	return screen.findByRole('region', { name: en.TYPING.RESULTS });
}

/**
 * The value shown with a label in the results.
 *
 * @param label - The label's text.
 * @returns The value's element.
 */
function resultOf(label: string) {
	const results = screen.getByRole('region', { name: en.TYPING.RESULTS });
	return within(results).getByText(label).nextElementSibling as HTMLElement;
}

describe('TypingPractice', () => {
	beforeEach(() => {
		stubResizeObserver();
		stubFontSet();
	});

	afterEach(() => {
		// unmount before the fakes go (see useCaretPosition.test.tsx)
		cleanup();
		vi.unstubAllGlobals();
		removeFontSet();
	});

	it('types into the text: each key colours its character', () => {
		const { field, char } = renderPractice();

		type(field, 'insertText', 'x');
		type(field, 'insertText', 'a');

		expect(char(0)).toHaveClass('text-typing-incorrect');
		expect(char(1)).toHaveClass('text-typing-correct');
		expect(char(2)).toHaveClass('text-typing-pending');
	});

	it('deletes with Backspace', () => {
		const { field, char } = renderPractice();

		type(field, 'insertText', 'x');
		type(field, 'deleteContentBackward', null);

		expect(char(0)).toHaveClass('text-typing-pending');
	});

	it('types what a composition composed (a dead key and e)', () => {
		const { field, char } = renderPractice();

		fireEvent(
			field,
			new CompositionEvent('compositionend', { data: 'é', bubbles: true })
		);

		expect(char(0)).toHaveClass('text-typing-correct');
	});

	it('ignores a paste', () => {
		const { field, char } = renderPractice();

		expect(fireEvent.paste(field)).toBe(false);
		type(field, 'insertFromPaste', 'éa');

		expect(char(0)).toHaveClass('text-typing-pending');
	});

	it('starts again on Esc', () => {
		const { field, char } = renderPractice();

		type(field, 'insertText', 'é');
		fireEvent.keyDown(field, { key: 'Escape' });

		expect(char(0)).toHaveClass('text-typing-pending');
	});

	it('shows the text’s length under it, the same while typing', () => {
		const { field } = renderPractice();
		// "éa bc": two words, five characters
		const line = screen.getByText(
			en.TYPING.CHARACTERS_other.replace('{{count, number}}', '5'),
			{ exact: false }
		);
		const shown = line.textContent;

		type(field, 'insertText', 'é');
		type(field, 'insertText', 'a');

		expect(line.textContent).toBe(shown);
		expect(line).toHaveTextContent(
			en.TYPING.WORDS_other.replace('{{count, number}}', '2')
		);
		// read by screen readers: outside the drawn text
		expect(line.closest('[aria-hidden="true"]')).toBeNull();
	});

	it('starts again from the Restart button, focus back in the field', async () => {
		const { field, char } = renderPractice();
		type(field, 'insertText', 'x');

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);

		expect(char(0)).toHaveClass('text-typing-pending');
		expect(field).toHaveFocus();
	});

	it('starts again from the Restart button once the run is finished', async () => {
		const { field, char } = renderPractice();
		typeAllRight(field);
		await findResults();

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);

		expect(char(4)).toHaveClass('text-typing-pending');
		expect(
			screen.queryByRole('region', { name: en.TYPING.RESULTS })
		).toBeNull();
	});

	it('keeps the results when a setting changes after the finish; Restart starts with it (owner, 10c: 2)', async () => {
		const { field, char, rerender } = renderPractice();
		typeAllRight(field);
		await findResults();

		rerender(
			<TypingPractice
				segments={TEXT}
				options={{ ...OPTIONS, errorMode: 'strict' }}
				display={DISPLAY}
			/>
		);
		expect(
			screen.getByRole('region', { name: en.TYPING.RESULTS })
		).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);
		// strict now: a wrong key holds the caret, the right one corrects it
		type(field, 'insertText', 'x');
		type(field, 'insertText', 'é');
		expect(char(0)).toHaveClass('text-typing-corrected');
	});

	it('shows the results in place of the text once the run is finished', async () => {
		const { field, container } = renderPractice();
		typeAllRight(field);

		expect(await findResults()).toBeVisible();
		expect(container.querySelector('[data-index]')).toBeNull();
		// the field stays, so Esc still restarts and focus has a place
		expect(field).toBeInTheDocument();
	});

	it('draws no progress bar once the run is finished: the typing is done (owner, 12.5j-5)', async () => {
		const { field, container } = renderPractice();
		expect(container.querySelector('[data-progress]')).toBeInTheDocument();

		typeAllRight(field);
		await findResults();

		expect(container.querySelector('[data-progress]')).toBeNull();
	});

	it('shows 100% for a run without a mistake', async () => {
		const { field } = renderPractice();
		typeAllRight(field);
		await findResults();

		expect(resultOf(en.TYPING.RESULT_ACCURACY)).toHaveTextContent('100%');
	});

	it('tells screen readers the result once, in a status line', async () => {
		const { field } = renderPractice();
		const status = screen.getByRole('status');
		expect(status).toHaveTextContent('');

		typeAllRight(field);

		// 5 right characters in 4 s: 5 × 60,000 ÷ 20,000 = 15
		expect(status).toHaveTextContent(
			en.TYPING.FINISHED.replace('{{wpm}}', '15').replace(
				'{{accuracy}}',
				'100%'
			)
		);
		await findResults();
	});

	it('brings the text back on Esc after the finish, the status line cleared', async () => {
		const { field, char } = renderPractice();
		typeAllRight(field);
		await findResults();

		fireEvent.keyDown(field, { key: 'Escape' });

		expect(char(0)).toHaveClass('text-typing-pending');
		expect(screen.getByRole('status')).toHaveTextContent('');
	});

	it('says a run under a second is too short to measure', async () => {
		const { field } = renderPractice();
		['é', 'a', ' ', 'b', 'c'].forEach((key, i) =>
			type(field, 'insertText', key, i * 100)
		);

		const results = await findResults();
		expect(within(results).getByText(en.TYPING.TOO_SHORT)).toBeVisible();
		expect(screen.getByRole('status')).toHaveTextContent(en.TYPING.TOO_SHORT);
	});

	it('reaches Restart with Tab from the field, and Enter restarts', async () => {
		const user = userEvent.setup();
		const { field, char } = renderPractice();
		act(() => field.focus());
		type(field, 'insertText', 'x');

		await user.tab();
		expect(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		).toHaveFocus();
		await user.keyboard('{Enter}');

		expect(char(0)).toHaveClass('text-typing-pending');
		expect(field).toHaveFocus();
	});

	it('shows the live figures on the length’s row, under the text', () => {
		const { container } = renderPractice();
		const figures = screen.getByText(en.TYPING.LIVE_SPEED).closest('dl');
		const length = screen.getByText(
			en.TYPING.CHARACTERS_other.replace('{{count, number}}', '5'),
			{ exact: false }
		);

		expect(figures?.parentElement).toBe(length.parentElement);
		// after the drawn text, outside what screen readers skip
		const surface = container.querySelector('[aria-hidden="true"]')!;
		expect(
			surface.compareDocumentPosition(figures!) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(figures?.closest('[aria-hidden="true"]')).toBeNull();
	});

	it('fills a bar between the text and its figures as the text is typed', () => {
		const { field, container } = renderPractice();
		const bar = container.querySelector<HTMLElement>('[data-progress]')!;
		const figures = screen.getByText(en.TYPING.LIVE_SPEED).closest('dl')!;
		// the bar comes after the text and before the row of figures
		const surface = container.querySelector('.h-\\[3lh\\]')!;
		expect(
			surface.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			bar.compareDocumentPosition(figures) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(bar.dataset.progress).toBe('0');

		// "éa bc": two of five characters
		type(field, 'insertText', 'é');
		type(field, 'insertText', 'a');
		expect(bar.dataset.progress).toBe('0.4');

		for (const key of [' ', 'b']) type(field, 'insertText', key);
		expect(bar.dataset.progress).toBe('0.8');

		// the last key finishes the run: no bar then (owner, 12.5j-5)
		type(field, 'insertText', 'c');
		expect(container.querySelector('[data-progress]')).toBeNull();
	});

	it('keeps the typing field out of what screen readers skip', () => {
		const { field } = renderPractice();

		// found by its role, so not inside aria-hidden; checked directly too
		expect(field.closest('[aria-hidden="true"]')).toBeNull();
	});

	it('draws nothing over the text, whether the field has focus or not', () => {
		const { field, container } = renderPractice();
		const drawn = container.innerHTML;

		// the owner, 9.3e: the text always shows, typing needs no extra step
		act(() => field.focus());
		expect(container.innerHTML).toBe(drawn);
		act(() => field.blur());
		expect(container.innerHTML).toBe(drawn);
	});

	it('puts focus in the field when a letter is typed with nothing focused', () => {
		const { field } = renderPractice();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(field).toHaveFocus();
	});

	it('puts focus in the field when a letter is typed on a focused button', () => {
		const { field } = renderPractice();
		const button = document.createElement('button');
		document.body.append(button);
		button.focus();

		fireEvent.keyDown(button, { key: 'a' });

		expect(field).toHaveFocus();
		button.remove();
	});

	it('puts focus in the field on a click on the text', () => {
		const { field, char } = renderPractice();

		fireEvent.click(char(3));

		expect(field).toHaveFocus();
	});

	it('keeps focus in the field when the text is pressed while typing', () => {
		const { field, char } = renderPractice();
		act(() => field.focus());

		// cancelled: a press on the text would move focus to the page
		expect(fireEvent.mouseDown(char(3))).toBe(false);
		expect(field).toHaveFocus();
	});

	it('puts focus in the field as it is shown when asked: after a search (plan 11g-3b: 3a)', () => {
		renderWithProviders(
			<TypingPractice
				segments={TEXT}
				options={OPTIONS}
				display={DISPLAY}
				focusOnStart
			/>
		);

		expect(
			screen.getByRole('textbox', { name: en.TYPING.INPUT_LABEL })
		).toHaveFocus();
	});

	it('leaves focus where it is otherwise', () => {
		renderPractice();

		expect(
			screen.getByRole('textbox', { name: en.TYPING.INPUT_LABEL })
		).not.toHaveFocus();
	});

	it('offers Next only once the run is finished (owner, 11e: 2a)', async () => {
		const { field } = renderPractice({ to: '/next' });
		expect(screen.queryByText(en.TYPING.NEXT)).not.toBeInTheDocument();

		typeAllRight(field);
		await findResults();

		expect(screen.getByRole('link', { name: en.TYPING.NEXT })).toHaveAttribute(
			'href',
			'/next'
		);
	});

	it('offers New Text before and during the run, then Next in its place once finished (owner, 0.7.1)', async () => {
		const { field } = renderPractice({ to: '/next' }, '/another');
		const newText = () =>
			screen.queryByRole('link', { name: en.TYPING.NEW_TEXT });
		expect(newText()).toHaveAttribute('href', '/another');
		expect(screen.queryByText(en.TYPING.NEXT)).not.toBeInTheDocument();

		// mid-run: still New Text
		type(field, 'insertText', 'é', 0);
		expect(newText()).toBeInTheDocument();

		['a', ' ', 'b', 'c'].forEach((key, i) =>
			type(field, 'insertText', key, (i + 1) * 1000)
		);
		await findResults();

		// finished: Restart or Next (owner: "it should just be restart or next")
		expect(newText()).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: en.TYPING.NEXT })).toHaveAttribute(
			'href',
			'/next'
		);

		// a new run: New Text again
		fireEvent.keyDown(field, { key: 'Escape' });
		expect(newText()).toBeInTheDocument();
		expect(screen.queryByText(en.TYPING.NEXT)).not.toBeInTheDocument();
	});

	it('says when the run finishes and when it starts again (plan 11h)', async () => {
		const onFinishedChange = vi.fn<(finished: boolean) => void>();
		const result = renderWithProviders(
			<TypingPractice
				segments={TEXT}
				options={OPTIONS}
				display={DISPLAY}
				onFinishedChange={onFinishedChange}
			/>
		);
		const field = screen.getByRole('textbox', { name: en.TYPING.INPUT_LABEL });
		expect(onFinishedChange).toHaveBeenLastCalledWith(false);

		typeAllRight(field);
		await findResults();
		expect(onFinishedChange).toHaveBeenLastCalledWith(true);

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);
		expect(onFinishedChange).toHaveBeenLastCalledWith(false);
		result.unmount();
	});
});

/** A timed test's settings (plan 12.5g): 30 seconds. */
const TIMED: RunOptions = { ...OPTIONS, timeLimitMs: 30_000 };

/**
 * Renders a timed run of the text.
 *
 * @param grow - How it grows after each event, if it does.
 * @returns The typing field, the text drawn, and Testing Library's result.
 */
function renderTimed(grow?: (run: RunState) => RunState) {
	const result = renderWithProviders(
		<TypingPractice
			segments={TEXT}
			options={TIMED}
			display={DISPLAY}
			grow={grow}
		/>
	);
	const field = screen.getByRole<HTMLTextAreaElement>('textbox', {
		name: en.TYPING.INPUT_LABEL,
	});
	const drawn = () =>
		[...result.container.querySelectorAll('[data-index]')]
			.map((char) => char.textContent)
			.join('');
	return { field, drawn, ...result };
}

describe('TypingPractice, a timed test (plan 12.5g)', () => {
	it("shows the time left in the length's place, and the bar the time used (owner, 12.5g: 1a, 2a)", () => {
		renderTimed();

		expect(
			screen.getByText(en.TYPING.TIME_LEFT).parentElement
		).toHaveTextContent(`${en.TYPING.TIME_LEFT} 0:30`);
		// a text that grows has no length to give
		expect(
			screen.queryByText(
				en.TYPING.CHARACTERS_other.replace('{{count, number}}', '5'),
				{ exact: false }
			)
		).not.toBeInTheDocument();
		expect(document.querySelector('[data-progress]')).toHaveAttribute(
			'data-progress',
			'0'
		);
	});

	it('finishes the run when the time is up, with no key after it, and shows its results', async () => {
		vi.useFakeTimers({ shouldAdvanceTime: true });
		try {
			const { field } = renderTimed();
			type(field, 'insertText', 'é', performance.now());

			await act(() => vi.advanceTimersByTimeAsync(30_000));

			expect(await findResults()).toBeInTheDocument();
			// nor the time's bar once it's over (owner, 12.5j-5)
			expect(document.querySelector('[data-progress]')).toBeNull();
		} finally {
			vi.useRealTimers();
		}
	});

	it('grows the text as it is typed, and Restart starts again from its start (12.4c: 5a)', async () => {
		const user = userEvent.setup();
		const { field, drawn } = renderTimed((run) =>
			run.index >= 2 && run.prepared.graphemes.length === 5
				? extendRun(run, 'gh')
				: run
		);
		expect(drawn()).toBe('éa bc');

		type(field, 'insertText', 'é', 0);
		type(field, 'insertText', 'a', 100);
		expect(drawn()).toBe('éa bc gh');

		await user.click(screen.getByRole('button', { name: en.TYPING.RESTART }));
		expect(drawn()).toBe('éa bc');
	});
});
