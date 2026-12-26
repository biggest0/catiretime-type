/**
 * An article's brief, for a list (its card in Browse): everything but the
 * paragraphs.
 */
export interface ArticleInfo {
	id: string;
	title: string;
	/** Left out when the backend sent none (some older articles). */
	summary?: string;
	/**
	 * When it was published, as the backend's ISO timestamp. It's shown in
	 * the page's language where it's drawn, and is a `<time>`'s `dateTime`
	 * as it is.
	 */
	datePublishedIso: string;
	/** A category's slug, e.g. `'politics'`. */
	mainCategory: string;
	subCategory: string[];
}

/** A page of the list, and how many articles match in all (for the pages). */
export interface ArticleResponse {
	articles: ArticleInfo[];
	count: number;
}

/** One article with its paragraphs: the text a run types. */
export interface ArticleDetail extends ArticleInfo {
	/** The article's text, one string per paragraph. */
	paragraphs: string[];
	/** The news outlet whose report the satire is about. */
	source: string;
	/** That report's address. */
	url: string;
}
