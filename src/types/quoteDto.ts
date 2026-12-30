// The quote shapes as the backend sends them (snake_case; handoff §22). Only
// `api/`, `store/api/` and `mappers/` use them: components, hooks and pages
// use `quoteTypes.ts`, and an ESLint rule stops them importing a `*Dto` file.
//
// Only the fields this app reads are listed. The backend also sends a
// quote's character count and its licence, which nothing here shows yet;
// the mapper leaves them behind.

/** One quote, in the corpus of its own language. */
export interface QuoteDTO {
	_id: string;
	text: string;
	author: string;
	/** The work it's from, when there is one. */
	work_title?: string;
	year?: number;
	/** A translated quote's translator. */
	translator?: string;
	/** The corpus it's in: a French quote is its own entry, its own id. */
	lang: 'en' | 'fr';
	/** Lowercase words in the quote's language; an empty list when none. */
	tags: string[];
	length: 'short' | 'medium' | 'long';
	/** Where the text was taken from, e.g. a digital library's page. */
	source_url?: string;
}

/** A page of the list, and how many quotes match in all. */
export interface QuotesResponseDTO {
	quotes: QuoteDTO[];
	count: number;
}

/** Random quotes, as the random route sends them. */
export interface RandomQuotesResponseDTO {
	/** 1 to the count asked, none of those left out. */
	quotes: QuoteDTO[];
}
