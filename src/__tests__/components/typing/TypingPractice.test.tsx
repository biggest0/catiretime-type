import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	removeFontSet,
	stubFontSet,
	stubResizeObserver,
} from '@/__tests__/helpers/layoutStubs';
import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TypingPractice from '@/components/typing/TypingPractice';
import en from '@/i18n/en/common.json';
import type { RunOptions, TextSegment } from '@/types/typingTypes';

/** "é" first, so a composition can type it. */
const TEXT: TextSegment[] = [{ text: 'éa bc', breakAfter: 'end' }];

const OPTIONS: RunOptions = {
	errorMode: 'lenient',
	typography: 'exact',
	lineBreaks: 'enter',
};

/**
 * Renders a run of `TEXT` and gives its parts.
 *
 * @returns The typing field, a character by index, and Testing Library's
 *   result.
 */
function renderPractice() {
	const result = renderWithProviders(
		<TypingPractice segments={TEXT} options={OPTIONS} />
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
 */
function type(field: HTMLElement, inputType: string, data: string | null) {
	fireEvent(
		field,
		new InputEvent('beforeinput', {
			inputType,
			data,
			bubbles: true,
			cancelable: true,
		})
	);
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

	it('keeps the typing field out of what screen readers skip', () => {
		const { field } = renderPractice();

		// found by its role, so not inside aria-hidden; checked directly too
		expect(field.closest('[aria-hidden="true"]')).toBeNull();
	});

	it('shows the overlay until the field has focus, and again when it leaves', () => {
		const { field } = renderPractice();
		const hint = () => screen.queryByText(en.TYPING.FOCUS_HINT);
		expect(hint()).toBeInTheDocument();

		act(() => field.focus());
		expect(hint()).toBeNull();

		act(() => field.blur());
		expect(hint()).toBeInTheDocument();
	});

	it('puts focus in the field when a character is typed with nothing focused', () => {
		const { field } = renderPractice();

		fireEvent.keyDown(document.body, { key: 'a' });

		expect(field).toHaveFocus();
		expect(screen.queryByText(en.TYPING.FOCUS_HINT)).toBeNull();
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
});
