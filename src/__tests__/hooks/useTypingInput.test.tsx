import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { useTypingInput } from '@/hooks/useTypingInput';
import type { EngineEvent } from '@/types/typingTypes';
import { BREAK } from '@/utils/typing/prepareText';

interface TestTextareaProps {
	onEvent: (event: EngineEvent) => void;
	onRestart: () => void;
}

/**
 * A textarea wired to the hook, as `HiddenInput` will be (plan 9.3).
 *
 * @param props - The hook's two callbacks.
 * @returns The textarea.
 */
function TestTextarea({ onEvent, onRestart }: TestTextareaProps) {
	const inputProps = useTypingInput({ onEvent, onRestart });

	return <textarea {...inputProps} aria-label="typing" />;
}

/**
 * Renders the test textarea with fresh spies.
 *
 * @returns The textarea, the spies and Testing Library's result.
 */
function renderTextarea() {
	const onEvent = vi.fn<(event: EngineEvent) => void>();
	const onRestart = vi.fn<() => void>();
	const result = renderWithProviders(
		<TestTextarea onEvent={onEvent} onRestart={onRestart} />
	);
	const textarea = screen.getByRole<HTMLTextAreaElement>('textbox');

	return { textarea, onEvent, onRestart, ...result };
}

/**
 * A `beforeinput` event as a browser sends it: cancelable, so a test can see
 * whether the hook cancelled it.
 *
 * @param inputType - What it would do (`insertText`, …).
 * @param data - The text it carries, or `null`.
 * @param isComposing - Whether it's a step inside a composition.
 * @returns The event, to dispatch.
 */
function beforeInput(
	inputType: string,
	data: string | null = null,
	isComposing = false
) {
	return new InputEvent('beforeinput', {
		inputType,
		data,
		isComposing,
		bubbles: true,
		cancelable: true,
	});
}

describe('useTypingInput', () => {
	it('keeps one space in the textarea, the caret after it', () => {
		const { textarea } = renderTextarea();

		expect(textarea.value).toBe(' ');
		expect(textarea.selectionStart).toBe(1);
		expect(textarea.selectionEnd).toBe(1);
	});

	it('turns off what would change the typed text', () => {
		const { textarea } = renderTextarea();

		expect(textarea).toHaveAttribute('autocomplete', 'off');
		expect(textarea).toHaveAttribute('autocorrect', 'off');
		expect(textarea).toHaveAttribute('autocapitalize', 'off');
		expect(textarea).toHaveAttribute('spellcheck', 'false');
	});

	it.each<[string, string | null, Partial<EngineEvent>]>([
		['insertText', 'a', { type: 'insert', text: 'a' }],
		['insertLineBreak', null, { type: 'insert', text: BREAK }],
		['deleteContentBackward', null, { type: 'deleteBackward' }],
		['deleteWordBackward', null, { type: 'deleteWordBackward' }],
	])('sends %s to the engine and cancels it', (inputType, data, expected) => {
		const { textarea, onEvent } = renderTextarea();

		const notCancelled = fireEvent(textarea, beforeInput(inputType, data));

		expect(notCancelled).toBe(false);
		expect(onEvent).toHaveBeenCalledExactlyOnceWith({
			...expected,
			t: expect.any(Number),
		});
		expect(textarea.value).toBe(' ');
	});

	it.each(['insertFromPaste', 'deleteSoftLineBackward', 'historyUndo'])(
		'cancels %s and sends nothing',
		(inputType) => {
			const { textarea, onEvent } = renderTextarea();

			expect(fireEvent(textarea, beforeInput(inputType, 'x'))).toBe(false);
			expect(onEvent).not.toHaveBeenCalled();
		}
	);

	describe('a composition (a dead key, an IME)', () => {
		it("leaves its steps to the browser: it's typed when it ends", () => {
			const { textarea, onEvent } = renderTextarea();

			const step = beforeInput('insertCompositionText', '\u00e9', true);

			expect(fireEvent(textarea, step)).toBe(true);
			expect(onEvent).not.toHaveBeenCalled();
		});

		it('sends its text when it ends, then keeps one space again', () => {
			const { textarea, onEvent } = renderTextarea();
			textarea.value = ' \u00e9';

			fireEvent.compositionEnd(textarea, { data: '\u00e9' });

			expect(onEvent).toHaveBeenCalledExactlyOnceWith({
				type: 'insert',
				text: '\u00e9',
				t: expect.any(Number),
			});
			expect(textarea.value).toBe(' ');
			expect(textarea.selectionStart).toBe(1);
		});

		it('sends nothing for one ended empty (cancelled)', () => {
			const { textarea, onEvent } = renderTextarea();
			textarea.value = ' \u00b4';

			fireEvent.compositionEnd(textarea, { data: '' });

			expect(onEvent).not.toHaveBeenCalled();
			expect(textarea.value).toBe(' ');
		});
	});

	it('puts the caret back after the space at each key', () => {
		// WebKit sends no deletion with nothing before the caret (plan 9.1)
		const { textarea } = renderTextarea();
		textarea.setSelectionRange(0, 0);

		fireEvent.keyDown(textarea, { key: 'Backspace' });

		expect(textarea.selectionStart).toBe(1);
		expect(textarea.selectionEnd).toBe(1);
	});

	it('restarts on Esc', () => {
		const { textarea, onRestart } = renderTextarea();

		fireEvent.keyDown(textarea, { key: 'Escape' });

		expect(onRestart).toHaveBeenCalledOnce();
	});

	it.each([
		['while composing', { isComposing: true }],
		['when an IME has just used it (229)', { keyCode: 229 }],
	])('leaves Esc to the IME %s', (_, fields) => {
		const { textarea, onRestart } = renderTextarea();
		textarea.setSelectionRange(0, 0);

		fireEvent.keyDown(textarea, { key: 'Escape', ...fields });

		expect(onRestart).not.toHaveBeenCalled();
		// the caret too: moving it would break the composition
		expect(textarea.selectionStart).toBe(0);
	});

	it('leaves Tab to the browser, so focus can leave', () => {
		const { textarea } = renderTextarea();

		expect(fireEvent.keyDown(textarea, { key: 'Tab' })).toBe(true);
	});

	it.each(['paste', 'drop'] as const)('cancels a %s', (type) => {
		const { textarea } = renderTextarea();

		expect(fireEvent[type](textarea)).toBe(false);
	});

	it('calls the latest callbacks after a re-render', () => {
		const { textarea, onEvent, rerender } = renderTextarea();
		const newOnEvent = vi.fn<(event: EngineEvent) => void>();
		const newOnRestart = vi.fn<() => void>();

		rerender(<TestTextarea onEvent={newOnEvent} onRestart={newOnRestart} />);
		fireEvent(textarea, beforeInput('insertText', 'a'));
		fireEvent.keyDown(textarea, { key: 'Escape' });

		expect(onEvent).not.toHaveBeenCalled();
		expect(newOnEvent).toHaveBeenCalledOnce();
		expect(newOnRestart).toHaveBeenCalledOnce();
	});

	it('stops listening once removed', () => {
		const { textarea, onEvent, unmount } = renderTextarea();

		unmount();

		expect(fireEvent(textarea, beforeInput('insertText', 'a'))).toBe(true);
		expect(onEvent).not.toHaveBeenCalled();
	});
});
