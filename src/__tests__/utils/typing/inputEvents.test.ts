import { describe, expect, it } from 'vitest';

import type { InputEventFields } from '@/types/typingTypes';
import { toEngineEvent } from '@/utils/typing/inputEvents';
import { BREAK } from '@/utils/typing/prepareText';

/**
 * A `beforeinput` event's fields, as a browser sends them outside a
 * composition.
 *
 * @param inputType - What the input would do (`insertText`, …).
 * @param data - The text it carries, or `null`.
 * @param timeStamp - When, in milliseconds.
 * @returns The fields `toEngineEvent` reads.
 */
function beforeInput(
	inputType: string,
	data: string | null = null,
	timeStamp = 100
): InputEventFields {
	return {
		type: 'beforeinput',
		inputType,
		data,
		isComposing: false,
		timeStamp,
	};
}

/**
 * A `compositionend` event's fields: the end of a dead key or an IME.
 *
 * @param data - The composed text.
 * @param timeStamp - When, in milliseconds.
 * @returns The fields `toEngineEvent` reads.
 */
function compositionEnd(data: string, timeStamp = 100): InputEventFields {
	return { type: 'compositionend', data, timeStamp };
}

describe('toEngineEvent', () => {
	it('types the text of an insertText', () => {
		expect(toEngineEvent(beforeInput('insertText', 'a'))).toEqual({
			type: 'insert',
			text: 'a',
			t: 100,
		});
	});

	it("keeps an event's whole text, however long", () => {
		expect(toEngineEvent(beforeInput('insertText', 'ab'))).toEqual({
			type: 'insert',
			text: 'ab',
			t: 100,
		});
	});

	it.each(['insertLineBreak', 'insertParagraph'])(
		'types a break for %s (Enter)',
		(inputType) => {
			expect(toEngineEvent(beforeInput(inputType))).toEqual({
				type: 'insert',
				text: BREAK,
				t: 100,
			});
		}
	);

	it('deletes a character for deleteContentBackward (Backspace)', () => {
		expect(toEngineEvent(beforeInput('deleteContentBackward'))).toEqual({
			type: 'deleteBackward',
			t: 100,
		});
	});

	it('deletes a word for deleteWordBackward (Alt+Backspace)', () => {
		expect(toEngineEvent(beforeInput('deleteWordBackward'))).toEqual({
			type: 'deleteWordBackward',
			t: 100,
		});
	});

	describe('a composition (a dead key, an IME)', () => {
		it('types its text when it ends', () => {
			expect(toEngineEvent(compositionEnd('\u00e9'))).toEqual({
				type: 'insert',
				text: '\u00e9',
				t: 100,
			});
		});

		// as Firefox sends it (measured, plan 9.1): both events carry the text
		it('types it once, not once more while composing', () => {
			const events: InputEventFields[] = [
				{
					type: 'beforeinput',
					inputType: 'insertCompositionText',
					data: '\u00e9',
					isComposing: true,
					timeStamp: 489,
				},
				compositionEnd('\u00e9', 489),
			];

			expect(events.map(toEngineEvent).filter(Boolean)).toEqual([
				{ type: 'insert', text: '\u00e9', t: 489 },
			]);
		});

		it('ignores any text typed while composing: its end carries it', () => {
			expect(
				toEngineEvent({ ...beforeInput('insertText', 'e'), isComposing: true })
			).toBeNull();
		});

		it('types nothing for a composition ended empty (cancelled)', () => {
			expect(toEngineEvent(compositionEnd(''))).toBeNull();
		});
	});

	it.each([null, ''])('ignores an insertText with no text (%j)', (data) => {
		expect(toEngineEvent(beforeInput('insertText', data))).toBeNull();
	});

	it.each([
		'insertFromPaste',
		'insertFromDrop',
		'insertReplacementText',
		'insertCompositionText',
		'insertFromComposition',
		'deleteCompositionText',
		'deleteSoftLineBackward',
		'deleteHardLineBackward',
		'deleteContentForward',
		'deleteWordForward',
		'historyUndo',
		'historyRedo',
		'formatBold',
	])('ignores %s', (inputType) => {
		expect(toEngineEvent(beforeInput(inputType, 'x'))).toBeNull();
	});

	it.each(['input', 'compositionstart', 'compositionupdate', 'keydown'])(
		'ignores a %s event',
		(type) => {
			expect(
				toEngineEvent({
					type,
					inputType: 'insertText',
					data: 'a',
					timeStamp: 100,
				})
			).toBeNull();
		}
	);

	it("takes the event's own time, in whole milliseconds", () => {
		// Chromium's times have tenths (measured, plan 9.1)
		expect(toEngineEvent(beforeInput('insertText', 'a', 515.2))?.t).toBe(515);
		expect(
			toEngineEvent(beforeInput('deleteContentBackward', null, 518.9))?.t
		).toBe(519);
		expect(toEngineEvent(compositionEnd('\u00e9', 520.5))?.t).toBe(521);
	});

	it("reads the browser's own event objects", () => {
		const typed = new InputEvent('beforeinput', {
			inputType: 'insertText',
			data: 'a',
		});
		const composed = new CompositionEvent('compositionend', {
			data: '\u00e9',
		});

		expect(toEngineEvent(typed)).toMatchObject({ type: 'insert', text: 'a' });
		expect(toEngineEvent(composed)).toMatchObject({
			type: 'insert',
			text: '\u00e9',
		});
	});
});
