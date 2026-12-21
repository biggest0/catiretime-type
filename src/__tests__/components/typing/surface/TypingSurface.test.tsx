import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingSurface from '@/components/typing/surface/TypingSurface';
import type { LineBreaks, RunState, TextSegment } from '@/types/typingTypes';
import { applyEvent, createRun } from '@/utils/typing/engine';
import { prepareText } from '@/utils/typing/prepareText';

/** An engine event without its time: the helper below adds one. */
type Typed =
	| { type: 'insert'; text: string }
	| { type: 'deleteBackward' }
	| { type: 'deleteWordBackward' };

/**
 * A run of a text, with some events applied.
 *
 * @param segments - The text.
 * @param events - What was typed (`t` added).
 * @param lineBreaks - How a break is typed.
 * @returns The run.
 */
function runOf(
	segments: TextSegment[],
	events: Typed[] = [],
	lineBreaks: LineBreaks = 'enter'
): RunState {
	const start = createRun(prepareText(segments, 'exact'), {
		errorMode: 'lenient',
		typography: 'exact',
		lineBreaks,
	});
	return events.reduce<RunState>(
		(run, event, i) => applyEvent(run, { ...event, t: i * 100 }),
		start
	);
}

/**
 * Renders the surface and gives its characters.
 *
 * @param run - The run to draw.
 * @returns Each character's element, by index.
 */
function renderSurface(run: RunState) {
	const { container } = renderWithProviders(<TypingSurface run={run} />);
	const chars = [...container.querySelectorAll<HTMLElement>('[data-index]')];
	return { container, chars };
}

const ONE_LINE: TextSegment[] = [{ text: 'ab cd', breakAfter: 'end' }];

describe('TypingSurface', () => {
	it('draws every character once, in order, with its index', () => {
		const { chars } = renderSurface(runOf(ONE_LINE));

		expect(chars.map((char) => char.dataset.index)).toEqual([
			'0',
			'1',
			'2',
			'3',
			'4',
		]);
		expect(chars.map((char) => char.textContent).join('')).toBe('ab cd');
	});

	it('colours each character by its state', () => {
		// "a" right, "b" wrong, then Backspace and "b" right: corrected
		const run = runOf(ONE_LINE, [
			{ type: 'insert', text: 'a' },
			{ type: 'insert', text: 'x' },
			{ type: 'deleteBackward' },
			{ type: 'insert', text: 'b' },
			{ type: 'insert', text: 'x' },
		]);
		const { chars } = renderSurface(run);

		expect(chars[0]).toHaveClass('text-typing-correct');
		expect(chars[1]).toHaveClass('text-typing-corrected');
		expect(chars[2]).toHaveClass('text-typing-incorrect');
		expect(chars[2]).toHaveClass('bg-typing-incorrect-bg');
		expect(chars[3]).toHaveClass('text-typing-pending');
	});

	it('keeps each word on one line: lines wrap only at the spaces', () => {
		const { chars } = renderSurface(runOf(ONE_LINE));

		expect(chars[0].parentElement).toBe(chars[1].parentElement);
		expect(chars[0].parentElement).toHaveClass('whitespace-nowrap');
		// the space between words is outside them
		expect(chars[2].parentElement).not.toHaveClass('whitespace-nowrap');
	});

	it('keeps a no-break space as it is', () => {
		const { chars } = renderSurface(
			runOf([{ text: 'mot\u00a0:', breakAfter: 'end' }])
		);

		expect(chars[3].textContent).toBe('\u00a0');
	});

	it('marks a line break with \u21b5 and starts a new line', () => {
		const { chars } = renderSurface(
			runOf([
				{ text: 'ab', breakAfter: 'line' },
				{ text: 'cd', breakAfter: 'end' },
			])
		);

		expect(chars[2].textContent).toBe('\u21b5');
		expect(chars[2].nextElementSibling?.tagName).toBe('BR');
	});

	it('leaves a gap after a paragraph', () => {
		const { chars } = renderSurface(
			runOf([
				{ text: 'ab', breakAfter: 'paragraph' },
				{ text: 'cd', breakAfter: 'end' },
			])
		);

		expect(chars[2].textContent).toBe('\u21b5');
		expect(chars[2].nextElementSibling).toHaveClass('block');
	});

	it('shows no \u21b5 when a space types a break too', () => {
		const { chars } = renderSurface(
			runOf(
				[
					{ text: 'ab', breakAfter: 'line' },
					{ text: 'cd', breakAfter: 'end' },
				],
				[],
				'space'
			)
		);

		expect(chars[2].textContent).toBe(' ');
		expect(chars[2].nextElementSibling?.tagName).toBe('BR');
	});

	it('is hidden from screen readers: the typing field speaks for it', () => {
		const { container } = renderSurface(runOf(ONE_LINE));

		expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
	});
});
