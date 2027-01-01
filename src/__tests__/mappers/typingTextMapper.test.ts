import { describe, expect, it } from 'vitest';

import { PARENT_SITE } from '@/constants/site';
import {
	mapArticleDetailToTypingText,
	mapDrillLessonToSegments,
	mapPassageToTypingText,
	mapQuoteToTypingText,
} from '@/mappers/typingTextMapper';
import type { ArticleDetail } from '@/types/articleTypes';
import type { PassageDetail } from '@/types/passageTypes';
import type { Quote } from '@/types/quoteTypes';
import { prepareText } from '@/utils/typing/prepareText';

const ID = '0ca44d28-1e3a-494d-bfbb-23948b6d4e96';

/**
 * An article as the app has it (11b's `ArticleDetail`).
 *
 * @param overrides - Fields to change.
 * @returns The article.
 */
function article(overrides: Partial<ArticleDetail> = {}): ArticleDetail {
	return {
		id: ID,
		title: 'Cat Wins Election',
		summary: 'A landslide.',
		datePublishedIso: '2026-03-27T10:00:00.000Z',
		mainCategory: 'politics',
		subCategory: ['government'],
		paragraphs: ['First paragraph.', 'Second paragraph.'],
		...overrides,
	};
}

describe('mapArticleDetailToTypingText', () => {
	it('gives each paragraph a segment, a paragraph break between, the end after the last', () => {
		expect(mapArticleDetailToTypingText(article()).segments).toEqual([
			{ text: 'First paragraph.', breakAfter: 'paragraph' },
			{ text: 'Second paragraph.', breakAfter: 'end' },
		]);
	});

	it('ends a one-paragraph article after its paragraph', () => {
		const text = mapArticleDetailToTypingText(
			article({ paragraphs: ['Only one.'] })
		);

		expect(text.segments).toEqual([{ text: 'Only one.', breakAfter: 'end' }]);
	});

	it('gives an article with no paragraphs no segments', () => {
		const text = mapArticleDetailToTypingText(article({ paragraphs: [] }));

		expect(text.segments).toEqual([]);
	});

	it('keeps the text as the backend sent it: the engine cleans it, in one place', () => {
		const paragraph = '  Two  spaces, and one at the end. ';

		const text = mapArticleDetailToTypingText(
			article({ paragraphs: [paragraph] })
		);

		expect(text.segments[0].text).toBe(paragraph);
	});

	it('is an article, with its id and title', () => {
		const text = mapArticleDetailToTypingText(article());

		expect(text).toMatchObject({
			id: ID,
			kind: 'article',
			title: 'Cat Wins Election',
		});
	});

	it('credits Çatire Time, with the address of the article there (owner, 11c: 1a)', () => {
		// a publisher's credit (owner, 12.3d: 1a)
		expect(mapArticleDetailToTypingText(article()).attribution).toEqual({
			type: 'publisher',
			publisher: PARENT_SITE.name,
			sourceUrl: `${PARENT_SITE.url}/article/${ID}`,
		});
	});

	it('keeps the id inside its own part of that address', () => {
		const text = mapArticleDetailToTypingText(article({ id: 'a/b?c' }));

		expect(text.attribution.sourceUrl).toBe(
			`${PARENT_SITE.url}/article/a%2Fb%3Fc`
		);
	});

	it('leaves the article as it was', () => {
		const given = article();
		const before = structuredClone(given);

		mapArticleDetailToTypingText(given);

		expect(given).toEqual(before);
	});
});

// Quotes and passages (plan 12.3d): a made-up author and original lines
// (plan §5.4: no published text in the tests).

/**
 * A quote as the app has it (12.3a's `Quote`).
 *
 * @param overrides - Fields to change.
 * @returns The quote.
 */
function quote(overrides: Partial<Quote> = {}): Quote {
	return {
		id: 'q1',
		text: 'The cat on the third floor keeps its own hours.',
		author: 'Mara Quill',
		workTitle: 'Notes from the Third Floor',
		year: 1911,
		translator: 'Jules Arden',
		lang: 'en',
		tags: ['cats'],
		lengthBand: 'short',
		sourceUrl: 'https://example.com/notes/1',
		...overrides,
	};
}

/**
 * A passage as the app has it (12.3b's `PassageDetail`), a poem's by default.
 *
 * @param overrides - Fields to change.
 * @returns The passage.
 */
function passage(overrides: Partial<PassageDetail> = {}): PassageDetail {
	return {
		id: 'p1',
		workId: 'w1',
		workTitle: 'Small Hours',
		author: 'Mara Quill',
		form: 'poem',
		lang: 'en',
		title: 'The Kettle',
		position: 2,
		lengthBand: 'short',
		paragraphs: [
			'The kettle hums before the house is up,\nthe window holds the fog.',
			'The cat comes down the stairs at six\nand asks for nothing much.',
		],
		year: 1908,
		sourceUrl: 'https://example.com/small-hours',
		...overrides,
	};
}

describe('mapQuoteToTypingText (plan 12.3d)', () => {
	it('gives the quote one segment, as sent', () => {
		expect(mapQuoteToTypingText(quote()).segments).toEqual([
			{
				text: 'The cat on the third floor keeps its own hours.',
				breakAfter: 'end',
			},
		]);
	});

	it('is a quote, with its id', () => {
		expect(mapQuoteToTypingText(quote())).toMatchObject({
			id: 'q1',
			kind: 'quote',
		});
	});

	it("credits the quote's author and work (owner, 12.3d: 1a)", () => {
		expect(mapQuoteToTypingText(quote()).attribution).toEqual({
			type: 'work',
			author: 'Mara Quill',
			workTitle: 'Notes from the Third Floor',
			year: 1911,
			translator: 'Jules Arden',
			sourceUrl: 'https://example.com/notes/1',
		});
	});

	it('credits a quote known only by its author with the name alone', () => {
		const bare = quote();
		delete bare.workTitle;
		delete bare.year;
		delete bare.translator;
		delete bare.sourceUrl;

		// strict: a field set to undefined isn't one left out
		expect(mapQuoteToTypingText(bare).attribution).toStrictEqual({
			type: 'work',
			author: 'Mara Quill',
		});
	});

	describe('its title: its opening words (owner, 12.3d: 2a)', () => {
		it('cuts a long quote at a word, about 40 characters, with "…"', () => {
			expect(mapQuoteToTypingText(quote()).title).toBe(
				'The cat on the third floor keeps its own…'
			);
		});

		it('keeps a short quote whole, with no "…"', () => {
			const short = quote({ text: 'The cat keeps its own hours.' });

			expect(mapQuoteToTypingText(short).title).toBe(
				'The cat keeps its own hours.'
			);
		});

		it('keeps a quote of exactly 40 characters whole', () => {
			const forty = 'The cat on the third floor keeps it all';
			expect([...`${forty}.`]).toHaveLength(40);

			expect(mapQuoteToTypingText(quote({ text: `${forty}.` })).title).toBe(
				`${forty}.`
			);
		});

		it('leaves no comma or space before the "…"', () => {
			const text = 'The cat on the third floor, it said, keeps its own hours.';

			expect(mapQuoteToTypingText(quote({ text })).title).toBe(
				'The cat on the third floor, it said…'
			);
		});

		it('cuts one long word where it must', () => {
			const text = 'Catcatcatcatcatcatcatcatcatcatcatcatcatcatcat';

			expect(mapQuoteToTypingText(quote({ text })).title).toBe(
				`${text.slice(0, 40)}…`
			);
		});

		it('reads the words as a reader sees them: spaces tidied, an accent whole', () => {
			// "é" sent as "e" + its accent is one character, never split
			const text = 'Le chat du troisie\u0300me   e\u0301tage garde ses heures.';

			expect(mapQuoteToTypingText(quote({ text })).title).toBe(
				'Le chat du troisième étage garde ses…'
			);
		});
	});
});

describe('mapPassageToTypingText (plan 12.3d)', () => {
	it("types a poem line by line: Enter after each line, a stanza's gap between stanzas (D10)", () => {
		expect(mapPassageToTypingText(passage()).segments).toEqual([
			{ text: 'The kettle hums before the house is up,', breakAfter: 'line' },
			{ text: 'the window holds the fog.', breakAfter: 'paragraph' },
			{ text: 'The cat comes down the stairs at six', breakAfter: 'line' },
			{ text: 'and asks for nothing much.', breakAfter: 'end' },
		]);
	});

	it("leaves a stanza's last \\n out of the text typed", () => {
		const poem = passage({
			paragraphs: ['One line,\nand another.\n', 'A last one.'],
		});
		const { graphemes, breaks } = prepareText(
			mapPassageToTypingText(poem).segments,
			'exact'
		);

		expect(graphemes.join('')).toBe('One line,\nand another.\nA last one.');
		expect(breaks.map(({ kind }) => kind)).toEqual(['line', 'paragraph']);
	});

	it('types prose by the paragraph, as an article', () => {
		const prose = passage({
			form: 'prose',
			paragraphs: ['First paragraph.', 'Second paragraph.'],
		});

		expect(mapPassageToTypingText(prose).segments).toEqual([
			{ text: 'First paragraph.', breakAfter: 'paragraph' },
			{ text: 'Second paragraph.', breakAfter: 'end' },
		]);
	});

	it('gives a passage with no paragraphs no segments', () => {
		for (const form of ['poem', 'prose'] as const) {
			expect(
				mapPassageToTypingText(passage({ form, paragraphs: [] })).segments
			).toEqual([]);
		}
	});

	it("is of its work's kind, Prose or Poems (12.5c), its own title its name (a poem's, a chapter's)", () => {
		expect(mapPassageToTypingText(passage({ form: 'poem' }))).toMatchObject({
			id: 'p1',
			kind: 'poem',
			title: 'The Kettle',
		});
		expect(mapPassageToTypingText(passage({ form: 'prose' })).kind).toBe(
			'prose'
		);
	});

	it('is named for its work when it has no title of its own', () => {
		const untitled = passage();
		delete untitled.title;

		expect(mapPassageToTypingText(untitled).title).toBe('Small Hours');
	});

	it("credits the work's author, its own title, the work and what's known of it", () => {
		// strict: no translator is none, not undefined
		expect(mapPassageToTypingText(passage()).attribution).toStrictEqual({
			type: 'work',
			author: 'Mara Quill',
			passageTitle: 'The Kettle',
			workTitle: 'Small Hours',
			year: 1908,
			sourceUrl: 'https://example.com/small-hours',
		});
	});

	it('leaves its own title out of the credit when it has none (12.5a)', () => {
		const untitled = passage();
		delete untitled.title;

		expect(mapPassageToTypingText(untitled).attribution).not.toHaveProperty(
			'passageTitle'
		);
	});

	it('credits a translation with its translator', () => {
		const translated = passage({ translator: 'Jules Arden' });

		expect(mapPassageToTypingText(translated).attribution).toMatchObject({
			translator: 'Jules Arden',
		});
	});

	it('leaves the quote and the passage as they were', () => {
		const givenQuote = quote();
		const givenPassage = passage();
		const before = structuredClone([givenQuote, givenPassage]);

		mapQuoteToTypingText(givenQuote);
		mapPassageToTypingText(givenPassage);

		expect([givenQuote, givenPassage]).toEqual(before);
	});
});

describe('mapDrillLessonToSegments (plan 12.5e)', () => {
	it('gives a lesson as written: each paragraph a segment, a paragraph break between, the end after the last', () => {
		expect(
			mapDrillLessonToSegments({
				id: '2',
				title: 'The reach up',
				keys: 'asdfjkl;ei',
				newKeys: 'ei',
				paragraphs: ['e i ei', 'de ki', 'eid ied'],
			})
		).toEqual([
			{ text: 'e i ei', breakAfter: 'paragraph' },
			{ text: 'de ki', breakAfter: 'paragraph' },
			{ text: 'eid ied', breakAfter: 'end' },
		]);
	});
});
