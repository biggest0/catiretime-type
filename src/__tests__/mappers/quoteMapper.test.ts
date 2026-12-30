import { describe, expect, it } from 'vitest';

import { mapDTOtoQuote } from '@/mappers/quoteMapper';
import type { QuoteDTO } from '@/types/quoteDto';

/**
 * A quote as the backend sends it: an original sentence by a made-up
 * author (plan §5.4: no published text in the tests).
 *
 * @param overrides - Fields to change.
 * @returns The quote.
 */
function quoteDTO(overrides: Partial<QuoteDTO> = {}): QuoteDTO {
	return {
		_id: 'q1',
		text: 'The cat on the third floor keeps its own hours.',
		author: 'Mara Quill',
		work_title: 'Notes from the Third Floor',
		year: 1911,
		translator: 'Jules Arden',
		lang: 'en',
		tags: ['cats', 'time'],
		length: 'short',
		source_url: 'https://example.com/notes/1',
		...overrides,
	};
}

/** What the backend also sends, which this app doesn't read yet. */
const UNREAD_FIELDS = { char_count: 48, license: 'public_domain' };

describe('mapDTOtoQuote (plan 12.3a)', () => {
	it("gives every field the app's name", () => {
		expect(mapDTOtoQuote(quoteDTO())).toEqual({
			id: 'q1',
			text: 'The cat on the third floor keeps its own hours.',
			author: 'Mara Quill',
			workTitle: 'Notes from the Third Floor',
			year: 1911,
			translator: 'Jules Arden',
			lang: 'en',
			tags: ['cats', 'time'],
			lengthBand: 'short',
			sourceUrl: 'https://example.com/notes/1',
		});
	});

	it('leaves behind what the app does not read', () => {
		const quote = mapDTOtoQuote({ ...quoteDTO(), ...UNREAD_FIELDS });

		for (const name of [...Object.keys(UNREAD_FIELDS), '_id', 'length']) {
			expect(quote).not.toHaveProperty(name);
		}
	});

	it('leaves each optional field out, not undefined, when the backend sent none', () => {
		const sent = quoteDTO();
		delete sent.work_title;
		delete sent.year;
		delete sent.translator;
		delete sent.source_url;

		const quote = mapDTOtoQuote(sent);

		for (const name of ['workTitle', 'year', 'translator', 'sourceUrl']) {
			expect(quote).not.toHaveProperty(name);
		}
	});

	it('keeps a quote with no tags as one with none', () => {
		expect(mapDTOtoQuote(quoteDTO({ tags: [] })).tags).toEqual([]);
	});
});
