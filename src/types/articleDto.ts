// The article shapes as the backend sends them (snake_case). Only `api/`,
// `store/api/` and `mappers/` use them: components, hooks and pages use
// `articleTypes.ts`, and an ESLint rule stops them importing a `*Dto` file.
//
// Only the fields this app reads are listed. The backend sends a few more
// (the views and likes, and the news report a satire is about, which this
// app doesn't show); the mapper leaves them behind.

/**
 * An article's brief, as the list sends it: everything but the paragraphs.
 * The text is in the language asked for, or in English when the article
 * hasn't been translated.
 */
export interface ArticleInfoDTO {
	_id: string;
	title: string;
	/** Missing on some older articles. */
	summary?: string;
	/** An ISO timestamp, e.g. `'2026-03-20T00:00:00.000Z'`. */
	date_published: string;
	/** A category's slug, e.g. `'politics'`. */
	main_category: string;
	/** Always an array, empty when there are none. */
	sub_category: string[];
}

/** A page of the list, and how many articles match in all. */
export interface ArticleInfoResponseDTO {
	articles: ArticleInfoDTO[];
	count: number;
}

/** One article with its paragraphs, as the by-id route sends it. */
export interface ArticleDetailDTO extends ArticleInfoDTO {
	/** The article's text, one string per paragraph. */
	paragraphs: string[];
}

/** Random articles, as the random route sends them (plan 11g-2, B23). */
export interface RandomArticlesResponseDTO {
	/** 1 to the count asked, each in the by-id route's shape. */
	articles: ArticleDetailDTO[];
}
