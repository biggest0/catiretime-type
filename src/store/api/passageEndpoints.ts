import type { Language } from '@/i18n/types';
import {
	mapDTOtoPassageDetail,
	mapDTOtoPassageInfo,
	mapDTOtoWork,
} from '@/mappers/passageMapper';
import { apiSlice } from '@/store/api/apiSlice';
import type { LengthBand } from '@/types/contentTypes';
import type {
	PassageDetailDTO,
	PassagesResponseDTO,
	RandomPassagesResponseDTO,
	WorksResponseDTO,
} from '@/types/passageDto';
import type {
	PassageDetail,
	PassageResponse,
	WorkForm,
	WorkResponse,
} from '@/types/passageTypes';

/**
 * What one page of the library's works asks for (Browse, plan 12.5).
 * `lang` chooses the corpus and is part of the cache's key.
 */
export interface WorksPageArg {
	/** The page, from 1. */
	page: number;
	/** How many works on a page (the backend holds it to 50). */
	limit: number;
	/** The corpus: `useLanguage()`'s. */
	lang: Language;
	/** Only prose, or only poems; both when left out. */
	form?: WorkForm;
	/** Only this author's, as a work names them (exact). */
	author?: string;
}

/** What one page of passages asks for (a work's, in Browse: plan 12.5). */
export interface PassagesPageArg {
	/** The page, from 1. */
	page: number;
	/** How many passages on a page (the backend holds it to 50). */
	limit: number;
	/** The corpus: `useLanguage()`'s. */
	lang: Language;
	/** Only this work's passages, in their order. */
	workId?: string;
	/** Only prose, or only poems; both when left out. */
	form?: WorkForm;
}

/** What a request for random passages asks for (handoff §22, as §20). */
export interface RandomPassagesArg {
	/** How many, 1 to 5 (the backend holds it there). */
	count: number;
	/**
	 * The passages to leave out, the latest seen first (the first 100
	 * read).
	 */
	exclude: readonly string[];
	/** The corpus: `useLanguage()`'s. */
	lang: Language;
	/** A search the passages must match (title, work, author, text). */
	q?: string;
	/** Only passages this long; any length when left out. */
	lengthBand?: LengthBand;
	/** Only prose, or only poems; both when left out. */
	form?: WorkForm;
	/**
	 * Which history entry asks (`location.key`). Never sent: it keeps one
	 * answer per entry in the cache, so a render, or Strict Mode, never asks
	 * again and the text stays the same, while a new entry asking the same
	 * gets other passages.
	 */
	entry: string;
}

/**
 * The library's calls (plan 12.3b, handoff §22): its works, and their
 * passages. They need no session: anyone can read them. Answers are mapped
 * to the app's types here (`transformResponse`), so components never see
 * the backend's shape. A failure comes back as the query's `error` (RTK
 * Query's `{ status, data }`, the backend's `code` in `data`), never
 * thrown. Values go in `params`, each encoded; one left undefined isn't
 * sent.
 */
export const passageEndpoints = apiSlice.injectEndpoints({
	endpoints: (build) => ({
		/** One page of the works, by author then title (Browse). */
		getWorksPage: build.query<WorkResponse, WorksPageArg>({
			query: ({ page, limit, lang, form, author }) => ({
				url: '/api/typing/works',
				params: { page, limit, lang, form, author },
			}),
			transformResponse: (response: WorksResponseDTO): WorkResponse => ({
				works: response.works.map(mapDTOtoWork),
				count: response.count,
			}),
		}),

		/** One page of passages, by work then position (Browse). */
		getPassagesPage: build.query<PassageResponse, PassagesPageArg>({
			query: ({ page, limit, lang, workId, form }) => ({
				url: '/api/typing/passages',
				params: { page, limit, lang, workId, form },
			}),
			transformResponse: (response: PassagesResponseDTO): PassageResponse => ({
				passages: response.passages.map(mapDTOtoPassageInfo),
				count: response.count,
			}),
		}),

		/**
		 * Random passages with their text: up to `count`, none of those in
		 * `exclude`. None left comes back as a 404 error with the code
		 * `NO_MATCH`.
		 */
		getRandomPassages: build.query<PassageDetail[], RandomPassagesArg>({
			query: ({ count, exclude, lang, q, lengthBand, form }) => ({
				url: '/api/typing/passages/random',
				// the ids as one value, comma-separated, as the backend reads them;
				// none left out sends none
				params: {
					count,
					exclude: exclude.length > 0 ? exclude.join(',') : undefined,
					lang,
					q,
					length: lengthBand,
					form,
				},
			}),
			transformResponse: (
				response: RandomPassagesResponseDTO
			): PassageDetail[] => response.passages.map(mapDTOtoPassageDetail),
		}),

		/**
		 * One passage with its text, by its id, in the language it's in (no
		 * `lang`: a passage is one corpus's). One the backend doesn't have
		 * comes back as a 404 error with the code `PASSAGE_NOT_FOUND`.
		 */
		getPassage: build.query<PassageDetail, string>({
			query: (id) => ({
				// encoded so it stays one part of the path: it will come from the
				// page's address, and "../" in it would send the request, with the
				// visitor's cookies, to another route (backports K92). "." and
				// ".." alone are still path steps once encoded: a caller refuses
				// them first (an id is a lowercase UUID).
				url: `/api/typing/passages/${encodeURIComponent(id)}`,
			}),
			transformResponse: (response: PassageDetailDTO): PassageDetail =>
				mapDTOtoPassageDetail(response),
		}),
	}),
});

export const {
	useGetWorksPageQuery,
	useGetPassagesPageQuery,
	useGetRandomPassagesQuery,
	useGetPassageQuery,
} = passageEndpoints;
