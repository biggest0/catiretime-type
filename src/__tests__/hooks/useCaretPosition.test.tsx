import { act, cleanup } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	removeFontSet,
	stubFontSet,
	stubLayout,
	stubResizeObserver,
} from '@/__tests__/helpers/layoutStubs';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { type CaretPosition, useCaretPosition } from '@/hooks/useCaretPosition';

/** Where the container is on the page. */
const CONTAINER = { left: 100, top: 50 };

/** The text's layout, which a test changes to move the characters. */
const layout = { charWidth: 10, charsPerLine: 10, lineHeight: 30 };

/**
 * Lays the characters out in lines inside the container, as a browser
 * would: `layout.charsPerLine` to a line, each `layout.charWidth` wide.
 *
 * @param element - The element measured.
 * @returns Its box on the page.
 */
function boxOf(element: HTMLElement) {
	const index = element.dataset.index;
	if (index === undefined) {
		return { ...CONTAINER, width: 300, height: 90 };
	}
	const line = Math.floor(Number(index) / layout.charsPerLine);
	const column = Number(index) % layout.charsPerLine;
	return {
		left: CONTAINER.left + column * layout.charWidth,
		top: CONTAINER.top + line * layout.lineHeight,
		width: layout.charWidth,
		height: 20,
	};
}

interface TestSurfaceProps {
	index: number;
	text: string;
	onRender: (caret: CaretPosition | null) => void;
}

/**
 * Characters with their `data-index`, in a container, as the surface will
 * draw them (plan 9.3).
 *
 * @param props - The caret's index, the text, and a spy for each render.
 * @returns The container.
 */
function TestSurface({ index, text, onRender }: TestSurfaceProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const caret = useCaretPosition(containerRef, index);
	onRender(caret);

	return (
		<div ref={containerRef}>
			{[...text].map((char, i) => (
				<span key={i} data-index={i}>
					{char}
				</span>
			))}
		</div>
	);
}

/**
 * Renders the test surface.
 *
 * @param index - Where the caret is.
 * @param text - The characters.
 * @returns The latest caret, the render spy and `rerender` with a new index.
 */
function renderSurface(index: number, text = 'abcdefghijklmno') {
	const onRender = vi.fn<(caret: CaretPosition | null) => void>();
	const result = renderWithProviders(
		<TestSurface index={index} text={text} onRender={onRender} />
	);
	return {
		caret: () => onRender.mock.lastCall?.[0],
		onRender,
		moveTo: (next: number) =>
			result.rerender(
				<TestSurface index={next} text={text} onRender={onRender} />
			),
		unmount: result.unmount,
	};
}

let resize: ReturnType<typeof stubResizeObserver>;
let fonts: ReturnType<typeof stubFontSet>;

describe('useCaretPosition', () => {
	beforeEach(() => {
		Object.assign(layout, { charWidth: 10, charsPerLine: 10 });
		stubLayout(boxOf);
		resize = stubResizeObserver();
		fonts = stubFontSet();
	});

	afterEach(() => {
		// unmount first: the hook lets go of document.fonts as it unmounts,
		// and the setup file's own cleanup would only run after this
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		removeFontSet();
	});

	it("gives the character's place in the container", () => {
		const { caret } = renderSurface(3);

		expect(caret()).toEqual({ left: 30, top: 0, height: 20 });
	});

	it('follows the index, onto the next line', () => {
		const { caret, moveTo } = renderSurface(3);

		moveTo(12);

		expect(caret()).toEqual({ left: 20, top: 30, height: 20 });
	});

	it('goes after the last character once the text is typed', () => {
		const { caret } = renderSurface(3, 'abc');

		// after "c": its right edge
		expect(caret()).toEqual({ left: 30, top: 0, height: 20 });
	});

	it('gives null with nothing to measure', () => {
		const { caret } = renderSurface(0, '');

		expect(caret()).toBeNull();
	});

	it('measures again, at the current index, when the container resizes', () => {
		const { caret, moveTo } = renderSurface(3);
		moveTo(12);

		layout.charsPerLine = 15;
		act(() => resize.resizeAll());

		expect(caret()).toEqual({ left: 120, top: 0, height: 20 });
	});

	it('measures again when a font finishes loading', async () => {
		const { caret } = renderSurface(3);
		// the check at mount (fonts already loaded) runs first
		await act(async () => {});

		fonts.startLoading();
		layout.charWidth = 12;
		await act(() => fonts.finishLoading());

		expect(caret()).toEqual({ left: 36, top: 0, height: 20 });
	});

	it("doesn't draw again when the caret didn't move", () => {
		const { onRender } = renderSurface(3);
		const renders = onRender.mock.calls.length;

		act(() => resize.resizeAll());

		expect(onRender).toHaveBeenCalledTimes(renders);
	});

	it('stops watching once removed', () => {
		const { unmount } = renderSurface(3);
		expect(resize.watching()).toBe(1);
		expect(fonts.listening()).toBe(1);

		unmount();

		expect(resize.watching()).toBe(0);
		expect(fonts.listening()).toBe(0);
	});
});
