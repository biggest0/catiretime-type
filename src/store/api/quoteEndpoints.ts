import type { Language } from '@/i18n/types';
import { mapDTOtoQuote } from '@/mappers/quoteMapper';
import { apiSlice } from '@/store/api/apiSlice';
import type { LengthBand } from '@/types/contentTypes';
import type {
	QuoteDTO,
	QuotesResponseDTO,
	RandomQuotesResponseDTO,
} from '@/types/quoteDto';
import type { Quote, QuoteResponse } from '@/types/quoteTypes';

/**
 * What one page of the quote list asks for (Browse, plan 12.5). `lang`
 * chooses the corpus and is part of the cache's key, so a language switch
 * loads that language's quotes by itself.
 */
export interface QuotesPageArg {
	/** The page, from 1. */
	page: number;
	/** How many quotes on a page (the backend holds it to 50). */
	limit: number;
	/** The corpus: `useLanguage()`'s. */
	lang: Language;
	/** Only quotes this long; every length when left out. */
	lengthBand?: LengthBand;
	/** Only this author's, as a quote names them (exact). */
	author?: string;
	/** Only quotes with this tag. */
	tag?: string;
}

/** What a request for random quotes asks for (handoff §22, as §20). */
export interface RandomQuotesArg {
	/** How many, 1 to 5 (the backend holds it there). */
	count: number;
	/** The quotes to leave out, the latest seen first (the first 100 read). */
	exclude: readonly string[];
	/** The corpus: `useLanguage()`'s. */
	lang: Language;
	/** A search the quotes must match (text, author, work); none: any. */
	q?: string;
	/** Only quotes this long; any length when left out. */
	lengthBand?: LengthBand;
	/**
	 * Which history entry asks (`location.key`). Never sent: it keeps one
	 * answer per entry in the cache, so a render, or Strict Mode, never asks
	 * again and the text stays the same, while a new entry asking the same
	 * gets other quotes.
	 */
	entry: string;
}

/**
 * The quote calls (plan 12.3a, handoff §22). They need no session: anyone
 * can read a quote. Answers are mapped to the app's types here
 * (`transformResponse`), so components never see the backend's shape. A
 * failure comes back as the query's `error` (RTK Query's `{ status, data }`,
 * the backend's `code` in `data`), never thrown. Values go in `params`, each
 * encoded; one left undefined isn't sent.
 */
export const quoteEndpoints = apiSlice.injectEndpoints({
	endpoints: (build) => ({
		/** One page of the quote list, by author (Browse). */
		getQuotesPage: build.query<QuoteResponse, QuotesPageArg>({
			query: ({ page, limit, lang, lengthBand, author, tag }) => ({
				url: '/api/typing/quotes',
				params: { page, limit, lang, length: lengthBand, author, tag },
			}),
			transformResponse: (response: QuotesResponseDTO): QuoteResponse => ({
				quotes: response.quotes.map(mapDTOtoQuote),
				count: response.count,
			}),
		}),

		/**
		 * Random quotes: up to `count`, none of those in `exclude`. None left
		 * comes back as a 404 error with the code `NO_MATCH`.
		 */
		getRandomQuotes: build.query<Quote[], RandomQuotesArg>({
			query: ({ count, exclude, lang, q, lengthBand }) => ({
				url: '/api/typing/quotes/random',
				// the ids as one value, comma-separated, as the backend reads them;
				// none left out sends none
				params: {
					count,
					exclude: exclude.length > 0 ? exclude.join(',') : undefined,
					lang,
					q,
					length: lengthBand,
				},
			}),
			transformResponse: (response: RandomQuotesResponseDTO): Quote[] =>
				response.quotes.map(mapDTOtoQuote),
		}),

		/**
		 * One quote by its id, in the language it's in (no `lang`: a quote is
		 * one corpus's). One the backend doesn't have comes back as a 404
		 * error with the code `QUOTE_NOT_FOUND`.
		 */
		getQuote: build.query<Quote, string>({
			query: (id) => ({
				// encoded so it stays one part of the path: it will come from the
				// page's address, and "../" in it would send the request, with the
				// visitor's cookies, to another route (backports K92). "." and
				// ".." alone are still path steps once encoded: a caller refuses
				// them first (an id is a lowercase UUID).
				url: `/api/typing/quotes/${encodeURIComponent(id)}`,
			}),
			transformResponse: (response: QuoteDTO): Quote => mapDTOtoQuote(response),
		}),
	}),
});

export const {
	useGetQuotesPageQuery,
	useGetRandomQuotesQuery,
	useGetQuoteQuery,
} = quoteEndpoints;
