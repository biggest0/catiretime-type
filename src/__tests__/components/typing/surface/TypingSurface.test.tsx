import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	removeFontSet,
	stubFontSet,
	stubLayout,
	stubLineHeight,
	stubResizeObserver,
} from '@/__tests__/helpers/layoutStubs';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingSurface from '@/components/typing/surface/TypingSurface';
import type { TypingDisplay } from '@/types/localStorageTypes';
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

/** The fake layout: 5 characters to a line, each line 30 px tall. */
const CHARS_PER_LINE = 5;
const LINE_HEIGHT = 30;

/**
 * Where the fake layout puts an element: a character by its index, the
 * rest at the corner.
 *
 * @param element - The element measured.
 * @returns Its box.
 */
function boxOf(element: HTMLElement) {
	if (element.dataset.index === undefined) {
		return { left: 0, top: 0, width: 50, height: 90 };
	}
	const index = Number(element.dataset.index);
	return {
		left: (index % CHARS_PER_LINE) * 10,
		top: Math.floor(index / CHARS_PER_LINE) * LINE_HEIGHT + 5,
		width: 10,
		height: 20,
	};
}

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
 * Renders the surface and gives its parts.
 *
 * @param run - The run to draw.
 * @param display - How to draw it (the defaults otherwise).
 * @returns Its outer box, the moving text, each character by index, and
 *   the caret (or `null`).
 */
function renderSurface(run: RunState, display = DISPLAY) {
	const { container } = renderWithProviders(
		<TypingSurface run={run} display={display} />
	);
	const surface = container.firstElementChild as HTMLElement;
	const chars = [...container.querySelectorAll<HTMLElement>('[data-index]')];
	return {
		container,
		surface,
		text: surface.firstElementChild as HTMLElement,
		chars,
		caret: container.querySelector<HTMLElement>('[data-caret]'),
	};
}

/**
 * A run of 25 characters with some keys typed (wrong ones: lenient mode
 * moves on), to put the caret on a given line of the fake layout.
 *
 * @param keys - How many keys to type.
 * @returns The run.
 */
function runTypedTo(keys: number) {
	return runOf(
		[{ text: 'abcdefghijklmnopqrstuvwxy', breakAfter: 'end' }],
		Array.from({ length: keys }, () => ({ type: 'insert' as const, text: '#' }))
	);
}

const ONE_LINE: TextSegment[] = [{ text: 'ab cd', breakAfter: 'end' }];

describe('TypingSurface', () => {
	beforeEach(() => {
		stubLayout(boxOf);
		stubLineHeight(LINE_HEIGHT);
		stubResizeObserver();
		stubFontSet();
	});

	afterEach(() => {
		// unmount before the fakes go (see useCaretPosition.test.tsx)
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		removeFontSet();
	});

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

	it('leaves a blank line after a paragraph: every line as tall', () => {
		const { chars } = renderSurface(
			runOf([
				{ text: 'ab', breakAfter: 'paragraph' },
				{ text: 'cd', breakAfter: 'end' },
			])
		);

		const lineEnd = chars[2].nextElementSibling;
		expect(chars[2].textContent).toBe('\u21b5');
		expect(lineEnd?.tagName).toBe('BR');
		expect(lineEnd?.nextElementSibling?.tagName).toBe('BR');
		expect(lineEnd?.nextElementSibling?.nextElementSibling).toBe(
			chars[3].parentElement
		);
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

	it('shows three lines at a time, at the medium size, by default', () => {
		const { surface } = renderSurface(runOf(ONE_LINE));

		expect(surface).toHaveClass('h-[3lh]', 'overflow-hidden', 'text-xl');
	});

	it.each([
		[5, 'h-[5lh]'],
		[3, 'h-[3lh]'],
	] as const)(
		'shows %s lines when asked (plan 10f)',
		(visibleLines, height) => {
			const { surface } = renderSurface(runOf(ONE_LINE), {
				...DISPLAY,
				visibleLines,
			});

			expect(surface).toHaveClass(height);
		}
	);

	it.each([
		['md', 'text-xl'],
		['lg', 'text-2xl'],
		['xl', 'text-3xl'],
	] as const)('draws the text at the %s size (plan 10f)', (fontSize, size) => {
		const { surface } = renderSurface(runOf(ONE_LINE), {
			...DISPLAY,
			fontSize,
		});

		// the size and the line height on the window, so `lh` is the text's
		expect(surface).toHaveClass(size, 'leading-relaxed');
	});

	it("draws the text in the style's own font by default (plan 10g)", () => {
		const { surface } = renderSurface(runOf(ONE_LINE));

		expect(surface).toHaveClass('font-typing');
		expect(surface).not.toHaveClass('font-plex-mono');
	});

	it('draws the text in IBM Plex Mono when chosen (owner, 10g: b3)', () => {
		const { surface } = renderSurface(runOf(ONE_LINE), {
			...DISPLAY,
			font: 'plex-mono',
		});

		// the chosen font's class only (cn() keeps the last font class too)
		expect(surface).toHaveClass('font-plex-mono');
		expect(surface).not.toHaveClass('font-typing');
	});

	it('keeps the caret on the second line with five lines too (owner, 10f: 1a)', () => {
		const { text } = renderSurface(runTypedTo(16), {
			...DISPLAY,
			visibleLines: 5,
		});

		expect(text.style.transform).toBe('translateY(-2lh)');
	});

	it.each([
		['on the first line', 3],
		['on the second line', 7],
	])("doesn't move the text with the caret %s", (_, keys) => {
		const { text } = renderSurface(runTypedTo(keys));

		expect(text.style.transform).toBe('translateY(0lh)');
	});

	it('moves the text up so the caret stays on the second line', () => {
		// the 17th character is on line 3: two lines go above the window
		const { text } = renderSurface(runTypedTo(16));

		expect(text.style.transform).toBe('translateY(-2lh)');
		expect(text).toHaveClass(
			'transition-transform',
			'motion-reduce:transition-none'
		);
	});

	it('draws the caret in the chosen look, jumping when not smooth (plan 10d)', () => {
		const { caret } = renderSurface(runTypedTo(7), {
			...DISPLAY,
			caretStyle: 'block',
			smoothCaret: false,
		});

		expect(caret).toHaveAttribute('data-caret', 'block');
		expect(caret?.className).not.toMatch(/transition/);
	});

	it('keeps sliding the text a line at a time when the caret jumps (owner, 10d: 2a)', () => {
		const { text } = renderSurface(runTypedTo(12), {
			...DISPLAY,
			smoothCaret: false,
		});

		expect(text).toHaveClass('transition-transform');
	});

	it('draws the caret at the character to type, inside the moving text', () => {
		const { text, caret } = renderSurface(runTypedTo(7));

		expect(caret?.parentElement).toBe(text);
		expect(caret?.style.transform).toBe('translate(20px, 35px)');
	});

	it('hides the caret once the run is finished', () => {
		const { caret } = renderSurface(runTypedTo(25));

		expect(caret).toBeNull();
	});

	it('is hidden from screen readers: the typing field speaks for it', () => {
		const { container } = renderSurface(runOf(ONE_LINE));

		expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
	});
});
