import type { Language } from '@/i18n/types';
import {
	mapDTOtoArticleDetail,
	mapDTOtoArticleInfo,
} from '@/mappers/articleMapper';
import { apiSlice } from '@/store/api/apiSlice';
import type {
	ArticleDetailDTO,
	ArticleInfoResponseDTO,
	RandomArticlesResponseDTO,
} from '@/types/articleDto';
import type { ArticleDetail, ArticleResponse } from '@/types/articleTypes';

/**
 * What one page of the article list asks for. `lang` is part of the cache's
 * key: a page in another language is another request, so a language switch
 * loads that language's articles by itself.
 */
export interface ArticlePageArg {
	/** The page, from 1. */
	page: number;
	/** How many articles on a page. */
	limit: number;
	/** A category's slug; every category when left out. */
	category?: string;
	/** The language to send the text in: `useLanguage()`'s. */
	lang: Language;
}

/** What one article asks for, cached per id and language. */
export interface ArticleDetailArg {
	id: string;
	/** The language to send the text in: `useLanguage()`'s. */
	lang: Language;
}

/** What a request for random articles asks for (plan 11g-2, handoff §20). */
export interface RandomArticlesArg {
	/** How many, 1 to 5 (the backend holds it there). */
	count: number;
	/**
	 * The articles to leave out, the run's and the latest seen first: the
	 * backend reads the first 100 (`randomExclude`).
	 */
	exclude: readonly string[];
	/** The language to send the text in: `useLanguage()`'s. */
	lang: Language;
	/** A search the articles must match (plan 11g-3b, handoff §19); none: any. */
	q?: string;
	/**
	 * Which history entry asks (`location.key`). Never sent: it keeps one
	 * answer per entry in the cache, so a render, or Strict Mode, never asks
	 * again and the text stays the same, while a new entry asking the same
	 * gets other articles.
	 */
	entry: string;
}

/**
 * The Çatire Time article calls. They need no session: anyone can read an
 * article. Answers are mapped to the app's types here (`transformResponse`),
 * so components never see the backend's shape. A failure comes back as the
 * query's `error` (RTK Query's `{ status, data }`, the backend's `code` in
 * `data`), never thrown.
 */
export const articleEndpoints = apiSlice.injectEndpoints({
	endpoints: (build) => ({
		/** One page of the article list, newest first (Browse). */
		getArticlesPage: build.query<ArticleResponse, ArticlePageArg>({
			query: ({ page, limit, category, lang }) => ({
				url: '/api/articles',
				// params, not a hand-built string: each value is encoded, so a
				// category with an & in it stays one value (Çatire's F015). One left
				// undefined isn't sent (RTK Query drops it), so no category asks
				// for all of them.
				params: { page, limit, category, lang },
			}),
			transformResponse: (
				response: ArticleInfoResponseDTO
			): ArticleResponse => ({
				articles: response.articles.map(mapDTOtoArticleInfo),
				count: response.count,
			}),
		}),

		/**
		 * One article with its paragraphs. An id the backend doesn't have
		 * comes back as a 404 error with the code `ARTICLE_NOT_FOUND`.
		 */
		getArticleDetail: build.query<ArticleDetail, ArticleDetailArg>({
			query: ({ id, lang }) => ({
				// The id is encoded so it stays one part of the path: it will come
				// from the page's address, and a "/" in it would otherwise let
				// "../" send the request, with the visitor's cookies, to another
				// route (backports K92). "." and ".." alone are still path steps
				// once encoded: a caller must refuse them before asking.
				url: `/api/articles/${encodeURIComponent(id)}`,
				params: { lang },
			}),
			transformResponse: (response: ArticleDetailDTO): ArticleDetail =>
				mapDTOtoArticleDetail(response),
		}),

		/**
		 * Random articles with their paragraphs (plan 11g-2): up to `count`,
		 * none of those in `exclude`, maybe fewer while others remain (the
		 * backend drops one without its text after the pick). None left comes
		 * back as a 404 error with the code `NO_MATCH`.
		 */
		getRandomArticles: build.query<ArticleDetail[], RandomArticlesArg>({
			query: ({ count, exclude, lang, q }) => ({
				url: '/api/articles/random',
				// the ids as one value, comma-separated, as the backend reads them;
				// none left out sends none, and no search none (undefined isn't
				// sent)
				params: {
					count,
					exclude: exclude.length > 0 ? exclude.join(',') : undefined,
					lang,
					q,
				},
			}),
			transformResponse: (
				response: RandomArticlesResponseDTO
			): ArticleDetail[] => response.articles.map(mapDTOtoArticleDetail),
		}),
	}),
});

export const {
	useGetArticlesPageQuery,
	useGetArticleDetailQuery,
	useGetRandomArticlesQuery,
} = articleEndpoints;
