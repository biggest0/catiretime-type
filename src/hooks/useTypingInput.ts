import { useEffect, useLayoutEffect, useRef } from 'react';

import type { EngineEvent } from '@/types/typingTypes';
import { toEngineEvent } from '@/utils/typing/inputEvents';

/**
 * What the textarea always holds: one space, the caret after it. WebKit
 * sends no deletion when there's nothing before the caret (measured, plan
 * 9.1), so it's never left empty.
 */
const KEPT_TEXT = ' ';

/**
 * The `keyCode` of a key an IME has taken: the key that ends a composition
 * can come after `compositionend`, with `isComposing` false (MDN, keydown).
 */
const IME_KEY_CODE = 229;

/**
 * Puts the textarea back to its one space, the caret after it.
 *
 * @param textarea - The hidden textarea.
 */
function keepOneSpace(textarea: HTMLTextAreaElement) {
	textarea.value = KEPT_TEXT;
	textarea.setSelectionRange(KEPT_TEXT.length, KEPT_TEXT.length);
}

/**
 * Whether a key belongs to a composition (a dead key, an IME), and so to
 * the IME, not to the page.
 *
 * @param event - The key.
 * @returns `true` while composing, or for the key that ended a composition.
 */
function isCompositionKey(event: KeyboardEvent): boolean {
	// keyCode is deprecated, but it's the only sign of the key that ended a
	// composition (MDN, keydown)
	return event.isComposing || event.keyCode === IME_KEY_CODE;
}

/** What to call when the keyboard does something. */
interface TypingInputHandlers {
	/** An engine event: typed text, Backspace, a word deleted. */
	onEvent: (event: EngineEvent) => void;
	/** Esc: start the run again. */
	onRestart: () => void;
}

/**
 * Reads the keyboard through a hidden textarea (plan 9.1b). The browser's
 * own events, not React's `onBeforeInput`, which is built from older events
 * and never says which input it is or fires for a deletion (react-dom 19.3).
 * - `beforeinput`: sent to the engine through `toEngineEvent`, then
 *   cancelled, so the textarea keeps its one space and paste, drop, undo
 *   and autocorrect change nothing; a composition's own steps are left to
 *   the browser;
 * - `compositionend`: its text sent, then the textarea back to one space;
 * - each key: the caret back after the space (WebKit: ArrowLeft then
 *   Backspace sent nothing, measured); Esc restarts; Tab is left alone, so
 *   focus can leave;
 * - `paste` and `drop`: cancelled.
 * Which keys delete a word is the browser's (owner, 9.1b): Alt+Backspace;
 * Ctrl+Backspace one character in Chrome and Safari on a Mac, nothing in
 * Firefox, a word on Windows.
 *
 * The textarea must be rendered with the component that calls the hook:
 * the listeners are added once, when it mounts.
 *
 * @param handlers - `onEvent` and `onRestart`; the latest ones are called.
 * @returns The textarea's props: its `ref` and the attributes that turn off
 *   what would change the typed text. Spread them on a `<textarea>`.
 */
export function useTypingInput({ onEvent, onRestart }: TypingInputHandlers) {
	const ref = useRef<HTMLTextAreaElement>(null);
	// the listeners are added once and read the latest callbacks here (not
	// useEffectEvent: eslint-plugin-react-hooks 5 doesn't know it)
	const handlers = useRef({ onEvent, onRestart });
	useLayoutEffect(() => {
		handlers.current = { onEvent, onRestart };
	});

	useEffect(() => {
		const textarea = ref.current;
		if (!textarea) return;
		keepOneSpace(textarea);

		/** @param event - Text, a deletion, or a composition's step. */
		const onBeforeInput = (event: InputEvent) => {
			// a composition's steps can't be cancelled: its end types it
			if (!event.isComposing) event.preventDefault();
			const engineEvent = toEngineEvent(event);
			if (engineEvent) handlers.current.onEvent(engineEvent);
		};

		/** @param event - The composition's end, with what it composed. */
		const onCompositionEnd = (event: CompositionEvent) => {
			keepOneSpace(textarea);
			const engineEvent = toEngineEvent(event);
			if (engineEvent) handlers.current.onEvent(engineEvent);
		};

		/** @param event - Any key, before the browser acts on it. */
		const onKeyDown = (event: KeyboardEvent) => {
			// moving the caret mid-composition would break it
			if (isCompositionKey(event)) return;
			if (event.key === 'Escape') handlers.current.onRestart();
			textarea.setSelectionRange(KEPT_TEXT.length, KEPT_TEXT.length);
		};

		/** @param event - A paste or a drop: nothing to type. */
		const cancel = (event: Event) => event.preventDefault();

		textarea.addEventListener('beforeinput', onBeforeInput);
		textarea.addEventListener('compositionend', onCompositionEnd);
		textarea.addEventListener('keydown', onKeyDown);
		textarea.addEventListener('paste', cancel);
		textarea.addEventListener('drop', cancel);
		return () => {
			textarea.removeEventListener('beforeinput', onBeforeInput);
			textarea.removeEventListener('compositionend', onCompositionEnd);
			textarea.removeEventListener('keydown', onKeyDown);
			textarea.removeEventListener('paste', cancel);
			textarea.removeEventListener('drop', cancel);
		};
	}, []);

	return {
		ref,
		autoComplete: 'off',
		autoCorrect: 'off',
		autoCapitalize: 'off',
		spellCheck: false,
	};
}
