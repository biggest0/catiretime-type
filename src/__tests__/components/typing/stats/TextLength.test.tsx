import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import TextLength from '@/components/typing/stats/TextLength';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import { prepareText } from '@/utils/typing/prepareText';

/**
 * Renders the line for a one-paragraph text.
 *
 * @param text - The text.
 * @param unit - What it counts besides characters: words, or a drill's
 *   chunks (12.5f).
 * @returns The line.
 */
function renderLength(text: string, unit: 'words' | 'chunks' = 'words') {
	const { container } = renderWithProviders(
		<TextLength
			prepared={prepareText([{ text, breakAfter: 'end' }], 'exact')}
			unit={unit}
		/>
	);
	return container.firstElementChild as HTMLElement;
}

/**
 * A count as the translation file writes it.
 *
 * @param form - The plural form's text, with `{{count, number}}` in it.
 * @param count - The number, already written in the page's language.
 * @returns The text shown.
 */
function filled(form: string, count: string) {
	return form.replace('{{count, number}}', count);
}

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

describe('TextLength', () => {
	it('says how many words and characters the text has', () => {
		const line = renderLength('The cat sat by the door.');

		expect(line).toHaveTextContent(
			`${filled(en.TYPING.WORDS_other, '6')} · ${filled(en.TYPING.CHARACTERS_other, '24')}`
		);
	});

	it('says one word and one character in the singular', () => {
		const line = renderLength('a');

		expect(line).toHaveTextContent(
			`${filled(en.TYPING.WORDS_one, '1')} · ${filled(en.TYPING.CHARACTERS_one, '1')}`
		);
	});

	it('says it in French, the numbers written the French way', async () => {
		await i18n.changeLanguage('fr');
		const line = renderLength('a'.repeat(1234));

		const thousands = new Intl.NumberFormat('fr').format(1234);
		expect(line.textContent).toBe(
			`${filled(fr.TYPING.WORDS_one, '1')} · ${filled(fr.TYPING.CHARACTERS_other, thousands)}`
		);
	});

	it('is quiet text, the dot between the counts not read out', () => {
		const line = renderLength('ab');

		expect(line).toHaveClass('text-sm', 'text-muted-foreground');
		expect(line.querySelector('[aria-hidden="true"]')).toHaveTextContent('·');
	});
});

describe('TextLength, a drill (plan 12.5f)', () => {
	it("counts chunks, not words: a drill's groups are no words (owner, 12.5f)", () => {
		const line = renderLength('as df () jk', 'chunks');

		expect(line).toHaveTextContent(
			`${filled(en.TYPING.CHUNK_COUNT_other, '4')} · ${filled(en.TYPING.CHARACTERS_other, '11')}`
		);
		expect(line).not.toHaveTextContent(/word/);
	});

	it('writes them in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		const line = renderLength('as', 'chunks');

		expect(line).toHaveTextContent(
			`${filled(fr.TYPING.CHUNK_COUNT_one, '1')} · ${filled(fr.TYPING.CHARACTERS_other, '2')}`
		);
	});
});
