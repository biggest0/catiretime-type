import { useEffect } from 'react';

/**
 * Where focus keeps its letters: a text field, an editable area, a
 * dropdown, its open list or a menu (each jumps to an item by its letter)
 * or a dialog. A link or a button uses no letters. A dropdown marked
 * `data-letters-to-text` passes them on, a native `select` or a combobox
 * button (the typing page's kind, plan 11g-3a, base-ui's Select since
 * 0.7.1: a visitor starting to type would switch kinds by their first
 * letters).
 */
const TAKES_TYPING =
	'input, textarea, select:not([data-letters-to-text]), [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="listbox"], [role="combobox"]:not([data-letters-to-text]), [role="dialog"], [role="alertdialog"]';

/**
 * Where something is on its way out: base-ui's `data-ending-style`, while
 * it fades, about 200 ms. Focus is still in it, and a key typed at once
 * was lost (measured in all three browsers): a dialog after Esc (plan
 * 10b), a dropdown's list after a choice (12.5e: a lesson chosen, then
 * typing; the kind's list too, since 0.7.1). So it keeps no letters,
 * whatever holds focus in it.
 */
const LEAVING = '[data-ending-style]';

/**
 * Whether a key types a letter (or a digit, or a sign): one character
 * (named keys such as `ArrowDown` or `Tab` are words), not a space, without
 * Ctrl or Cmd. A space presses a button or scrolls the page, and Ctrl or
 * Cmd make a browser shortcut.
 *
 * @param event - The key.
 * @returns `true` for a key that types a character.
 */
export function typesCharacter(
	event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey'>
): boolean {
	return (
		event.key.length === 1 &&
		event.key !== ' ' &&
		!event.ctrlKey &&
		!event.metaKey
	);
}

/**
 * Whether focus is somewhere that keeps its letters (`TAKES_TYPING`), the
 * typing field itself included, and isn't on its way out (`LEAVING`).
 *
 * @returns `true` when a letter typed now belongs where focus is.
 */
function focusTakesTyping(): boolean {
	const focused = document.activeElement;
	return (
		focused?.closest(TAKES_TYPING) != null && focused.closest(LEAVING) == null
	);
}

/**
 * Sends typing to the typing field wherever focus is, unless it's somewhere
 * that keeps its letters (plan 9.3e; owner: the text always shows, and
 * typing needs no click first). A letter typed with nothing focused, or on
 * a link or a button, moves focus to the field, and the browser then types
 * that same key there (measured in all three browsers, 9.3c and 9.3e).
 *
 * @param focusField - Puts focus in the typing field. Keep it stable
 *   (`useCallback`): a new function adds the listener again.
 */
export function useTypeToFocus(focusField: () => void) {
	useEffect(() => {
		/** @param event - Any key, anywhere on the page. */
		const onKeyDown = (event: KeyboardEvent) => {
			if (typesCharacter(event) && !focusTakesTyping()) focusField();
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [focusField]);
}
