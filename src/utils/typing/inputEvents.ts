/**
 * Turns the browser's input events into the engine's (plan 9.1a). A pure
 * function: it reads the event's fields and nothing else, so every rule is a
 * unit test; the hook that listens to the page comes in 9.1b.
 */

import type { EngineEvent, InputEventFields } from '@/types/typingTypes';
import { BREAK } from '@/utils/typing/prepareText';

/**
 * The engine's event for a `beforeinput` or `compositionend` event:
 * - typed text (`insertText`) types it, Enter (`insertLineBreak`,
 *   `insertParagraph`) a break;
 * - Backspace (`deleteContentBackward`) deletes a character, Alt+Backspace
 *   (`deleteWordBackward`) a word;
 * - a composition (a dead key, an IME) types its text once, when it ends:
 *   what comes while composing is ignored (Firefox sends the text then too,
 *   measured, plan 9.1);
 * - anything else types nothing: paste, drop, Cmd+Backspace, forward
 *   deletion, undo, autocorrect.
 *
 * The time is the event's own (when the key happened, not when this code
 * ran), in whole milliseconds: Chromium gives tenths, the others whole ones.
 *
 * @param event - The browser's event, or its fields.
 * @returns The engine's event, or `null` when it types nothing.
 */
export function toEngineEvent(event: InputEventFields): EngineEvent | null {
	const t = Math.round(event.timeStamp);

	// a composition is typed once, at its end, with what it composed
	if (event.type === 'compositionend') {
		return event.data ? { type: 'insert', text: event.data, t } : null;
	}
	if (event.type !== 'beforeinput' || event.isComposing) return null;

	switch (event.inputType) {
		case 'insertText':
			return event.data ? { type: 'insert', text: event.data, t } : null;
		case 'insertLineBreak':
		case 'insertParagraph':
			return { type: 'insert', text: BREAK, t };
		case 'deleteContentBackward':
			return { type: 'deleteBackward', t };
		case 'deleteWordBackward':
			return { type: 'deleteWordBackward', t };
		default:
			return null;
	}
}
