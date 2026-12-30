import type { QuoteDTO } from '@/types/quoteDto';
import type { Quote } from '@/types/quoteTypes';

/**
 * Turns the backend's quote into the app's (plan 12.3a). Only the fields the
 * app reads are copied, so nothing else the backend sends (its character
 * count, its licence) reaches the screen; `length` becomes `lengthBand`, as
 * it isn't a count.
 *
 * @param dto - The quote as the backend sent it.
 * @returns The app's quote, e.g. `{ id, text, author, lang, tags,
 *   lengthBand }`. `workTitle`, `year`, `translator` and `sourceUrl` are
 *   left out when the backend sent none.
 */
export function mapDTOtoQuote(dto: QuoteDTO): Quote {
	const quote: Quote = {
		id: dto._id,
		text: dto.text,
		author: dto.author,
		lang: dto.lang,
		tags: dto.tags,
		lengthBand: dto.length,
	};
	if (dto.work_title !== undefined) quote.workTitle = dto.work_title;
	if (dto.year !== undefined) quote.year = dto.year;
	if (dto.translator !== undefined) quote.translator = dto.translator;
	if (dto.source_url !== undefined) quote.sourceUrl = dto.source_url;
	return quote;
}
