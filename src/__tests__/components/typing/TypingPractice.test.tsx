import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
		for (const key of ['é', 'a', ' ', 'b', 'c']) type(field, 'insertText', key);
		expect(char(4)).toHaveClass('text-typing-correct');

		await userEvent.click(
			screen.getByRole('button', { name: en.TYPING.RESTART })
		);

		expect(char(4)).toHaveClass('text-typing-pending');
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

		for (const key of [' ', 'b', 'c']) type(field, 'insertText', key);
		expect(bar.dataset.progress).toBe('1');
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
});
