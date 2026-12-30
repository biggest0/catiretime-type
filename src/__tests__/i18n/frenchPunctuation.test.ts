import { describe, expect, it } from 'vitest';

import { leafEntries } from '@/__tests__/helpers/translationEntries';
import { DRILL_LESSONS } from '@/constants/drillLessons';
import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import frCommon from '@/i18n/fr/common.json';

// The French is Quebec French (owner, plan 4.4 CB), spaced as the Office
// québécois de la langue française's table gives it: no space before ? ! ;
// (where France puts one), a no-break space before : and inside « ». An
// ordinary space there would also let the mark wrap onto a line by itself.

/** The no-break space (U+00A0), written `\u00a0` in common.json. */
const NO_BREAK = '\u00a0';

/**
 * Names a character so a failure message shows what an invisible one is.
 *
 * @param char - One character.
 * @returns E.g. `U+00A0`.
 */
const codePoint = (char: string) =>
	`U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;

/**
 * Checks one French string against the spacing rules.
 *
 * @param text - The translation.
 * @returns One line per mark spaced wrongly; empty when all are right.
 */
function spacingProblems(text: string): string[] {
	const problems: string[] = [];
	for (const [index, char] of [...text].entries()) {
		const before = [...text][index - 1] ?? '';
		const after = [...text][index + 1] ?? '';

		// ? ! ; touch the word before them
		if ('?!;'.includes(char) && /\s/.test(before)) {
			problems.push(`${codePoint(before)} before "${char}"`);
		}
		// : takes a no-break space before it, except in a time (12:30)
		const inTime = /\d/.test(before) && /\d/.test(after);
		if (char === ':' && !inTime && before !== NO_BREAK) {
			problems.push(`${before ? codePoint(before) : 'nothing'} before ":"`);
		}
		// « » hold their words with no-break spaces
		if (char === '«' && after !== NO_BREAK) {
			problems.push('no no-break space after "«"');
		}
		if (char === '»' && before !== NO_BREAK) {
			problems.push('no no-break space before "»"');
		}
	}
	return problems;
}

describe('French punctuation (Quebec, owner CB)', () => {
	it('spaces every ? ! ; : « » as the OQLF does', () => {
		const wrong = leafEntries(frCommon).flatMap(([path, value]) =>
			spacingProblems(String(value)).map((problem) => `${path}: ${problem}`)
		);

		expect(wrong).toEqual([]);
	});

	it('spaces the Practice texts the same way (plan 11g)', () => {
		const wrong = PRACTICE_TEXTS.flatMap(({ id, segments }) =>
			segments.fr.flatMap(({ text }) =>
				spacingProblems(text).map((problem) => `text ${id}: ${problem}`)
			)
		);

		expect(wrong).toEqual([]);
	});

	it("spaces the drill lessons' titles the same way (plan 12.4a)", () => {
		const wrong = DRILL_LESSONS.flatMap(({ id, title }) =>
			spacingProblems(title.fr).map((problem) => `lesson ${id}: ${problem}`)
		);

		expect(wrong).toEqual([]);
	});

	it('catches each kind of mistake (the rules themselves)', () => {
		expect(spacingProblems('Oublié ?')).toEqual(['U+0020 before "?"']);
		expect(spacingProblems(`Envoyé${NO_BREAK}!`)).toEqual([
			'U+00A0 before "!"',
		]);
		expect(spacingProblems('Contenir :')).toEqual(['U+0020 before ":"']);
		expect(spacingProblems('Contenir:')).toEqual(['U+0072 before ":"']);
		expect(spacingProblems(`« mot${NO_BREAK}»`)).toEqual([
			'no no-break space after "«"',
		]);
		// right: nothing to report
		expect(spacingProblems(`Oublié? Envoyé! À${NO_BREAK}: 12:30`)).toEqual([]);
	});
});
