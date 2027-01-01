import type { Language } from '@/i18n/types';
import { mapDTOtoDrillLesson } from '@/mappers/drillMapper';
import { apiSlice } from '@/store/api/apiSlice';
import type { DrillLessonsResponseDTO } from '@/types/drillDto';
import type { DrillLesson } from '@/types/drillTypes';

/**
 * What the drill lessons' list asks for. `lang` gives the titles in the
 * page's language (a lesson's keys and text are the same in every one) and
 * is part of the cache's key, so a language switch asks again.
 */
export interface DrillLessonsArg {
	/** The titles' language: `useLanguage()`'s. */
	lang: Language;
}

/**
 * The backend's drill lessons (plan 12.3c, handoff §22, D23): one list,
 * every lesson, in the backend's order; the app lists them after its twenty
 * own (12.4). No session needed, no paging, and no route by id: a lesson's
 * address finds it in this list (cached). The answer is mapped here, so
 * components never see the backend's shape; a failure comes back as the
 * query's `error`, never thrown.
 */
export const drillEndpoints = apiSlice.injectEndpoints({
	endpoints: (build) => ({
		/** Every lesson the backend has, in its order. */
		getDrillLessons: build.query<DrillLesson[], DrillLessonsArg>({
			query: ({ lang }) => ({ url: '/api/typing/drills', params: { lang } }),
			transformResponse: (response: DrillLessonsResponseDTO): DrillLesson[] =>
				response.drills.map(mapDTOtoDrillLesson),
		}),
	}),
});

export const { useGetDrillLessonsQuery } = drillEndpoints;
