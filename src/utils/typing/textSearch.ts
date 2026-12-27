import type { Language } from '@/i18n/types';
import type { TextSegment } from '@/types/typingTypes';
import { plainKey } from '@/utils/typing/match';

/**
 * A text as a search compares it: one form for every way of writing the
 * same letter (NFC), each glyph as its plain key (`’` as `'`, `«` as `"`,
 * a no-break space as a space: `plainKey`, the typing's own table), in
 * lowercase for its language, each run of spaces one space.
 *
 * @param text - A paragraph, or the search.
 * @param language - Its language (lowercasing follows it).
 * @returns E.g. `"don't," she said.` for `“Don’t,” she said.`
 */
function searchForm(text: string, language: Language): string {
	return Array.from(text.normalize('NFC'), plainKey)
		.join('')
		.toLocaleLowerCase(language)
		.replace(/\s+/g, ' ');
}

/**
 * Whether a text holds a search (plan 11g-3b; owner, 11g-3: 4a): the words
 * as typed, letter case ignored, and a straight quote or apostrophe for a
 * curly one and back (owner, 11g-3b: 4a), as the typing itself takes them
 * (with a plain space for a no-break one, French). Accents count: `cafe`
 * isn't `café`. Paragraph by paragraph, so the end of one and the start of
 * the next never make a match. The Practice texts are searched this way;
 * the news is searched by the backend (handoff §19).
 *
 * @param segments - The text's paragraphs.
 * @param search - What's searched (`cleanSearch`ed).
 * @param language - The text's language.
 * @returns `true` when a paragraph holds it, e.g. for `"don't"` in
 *   `“Don’t,” she said.`
 */
export function matchesSearch(
	segments: readonly TextSegment[],
	search: string,
	language: Language
): boolean {
	const wanted = searchForm(search, language);
	return segments.some(({ text }) =>
		searchForm(text, language).includes(wanted)
	);
}
