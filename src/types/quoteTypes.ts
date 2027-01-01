import type { Language } from '@/i18n/types';
import type { LengthBand } from '@/types/contentTypes';

/** One quote, as the app reads it (plan 12.3a, handoff §22). */
export interface Quote {
	id: string;
	text: string;
	author: string;
	/** The work it's from; left out when the backend sent none. */
	workTitle?: string;
	/** Left out when the backend sent none. */
	year?: number;
	/** A translated quote's translator; left out when it isn't one. */
	translator?: string;
	/**
	 * The corpus it's in: a quote is in one language, and a French one is its
	 * own text, with its own id (nothing is translated, handoff §22).
	 */
	lang: Language;
	/** Lowercase words in the quote's language, shown as written. */
	tags: string[];
	/** How long it is to type (`length` as sent: a count, said this way). */
	lengthBand: LengthBand;
	/** Where the text was taken from; left out when the backend sent none. */
	sourceUrl?: string;
}

/** A page of the list, and how many quotes match in all (for the pages). */
export interface QuoteResponse {
	quotes: Quote[];
	count: number;
}
