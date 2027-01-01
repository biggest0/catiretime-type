import { skipToken } from '@reduxjs/toolkit/query/react';
import { useEffect, useMemo, useState } from 'react';

import type { BuiltInDrillLesson } from '@/constants/drillLessons';
import { useLanguage } from '@/hooks/useLanguage';
import { useGetDrillLessonsQuery } from '@/store/api/drillEndpoints';
import type { DrillLesson } from '@/types/drillTypes';

/** Where a list of lessons is: on its way, here, or failed. */
export type LessonsStatus = 'loading' | 'ready' | 'failed';

/** The drill lessons the typing page lists (plan 12.5e). */
export interface DrillLessons {
	/**
	 * The twenty built into the app, by number, titled in the page's
	 * language, then the backend's once they've come, in its order; none
	 * while the twenty's file is on its way.
	 */
	lessons: readonly DrillLesson[];
	/** The twenty's file. */
	builtIn: LessonsStatus;
	/** The backend's list. */
	backend: LessonsStatus;
	/** Asks again for whichever failed. */
	retry: () => void;
}

/** The twenty, once their file has come: every caller's from then on. */
let loaded: readonly BuiltInDrillLesson[] | null = null;
/** Their file on its way: one request, whoever asks. */
let loading: Promise<readonly BuiltInDrillLesson[]> | null = null;

/**
 * Loads the twenty's file, once (plan 12.4a: only Drills shows them, so
 * they're not in the main file; Vite makes the `import()` a file of its
 * own). A failure can be tried again.
 *
 * @returns The twenty, built in.
 */
function loadBuiltIn(): Promise<readonly BuiltInDrillLesson[]> {
	loading ??= import('@/constants/drillLessons').then(
		({ DRILL_LESSONS }) => (loaded = DRILL_LESSONS),
		(error: unknown) => {
			loading = null;
			throw error;
		}
	);
	return loading;
}

/**
 * The drill lessons, for the typing page's Drills (plan 12.5e, D23): the
 * twenty built into the app first, numbered 1 to 20 (their ids), then the
 * backend's, in its order, numbered on from 21 where they're listed (their
 * ids are UUIDs). Nothing is loaded or asked until Drills is shown
 * (`wanted`): then the twenty's file, its own (`loadBuiltIn`), and the
 * backend's list (`getDrillLessons`), at once. Each comes on its own: a
 * built-in lesson never waits for the backend, and with the backend's
 * list failed the twenty are still there.
 *
 * Titles are in the page's language: the twenty's from their file, the
 * backend's asked again in it. A lesson's keys and text are the same in
 * every language, so while the new language's list is on its way the last
 * one's stays (`data`, not `currentData`): a lesson being typed stays.
 *
 * @param wanted - Whether Drills is shown.
 * @returns The lessons, and where each list is, e.g. `{ lessons: [20…],
 *   builtIn: 'ready', backend: 'loading', retry }`.
 */
export function useDrillLessons(wanted: boolean): DrillLessons {
	const language = useLanguage();
	// another caller may have loaded them already: no wait then
	const [builtIn, setBuiltIn] = useState(loaded);
	const [failed, setFailed] = useState(false);
	const twenty = builtIn ?? loaded;

	// the twenty's file, once Drills is shown (again after a failure, on
	// retry)
	useEffect(() => {
		if (!wanted || twenty !== null || failed) return;
		let current = true;
		loadBuiltIn().then(
			(lessons) => {
				if (current) setBuiltIn(lessons);
			},
			() => {
				if (current) setFailed(true);
			}
		);
		return () => {
			current = false;
		};
	}, [wanted, twenty, failed]);

	const backendRead = useGetDrillLessonsQuery(
		wanted ? { lang: language } : skipToken
	);
	const backendLessons = backendRead.data;

	// the twenty first, then the backend's: none without the twenty, so the
	// numbers never shift
	const lessons = useMemo(() => {
		if (twenty === null) return [];
		const own = twenty.map((lesson): DrillLesson => ({
			id: String(lesson.id),
			title: lesson.title[language],
			keys: lesson.keys,
			newKeys: lesson.newKeys,
			paragraphs: [...lesson.paragraphs],
		}));
		return [...own, ...(backendLessons ?? [])];
	}, [twenty, backendLessons, language]);

	let backend: LessonsStatus = 'loading';
	if (backendLessons) backend = 'ready';
	else if (backendRead.isError && !backendRead.isFetching) backend = 'failed';

	return {
		lessons,
		builtIn: twenty !== null ? 'ready' : failed ? 'failed' : 'loading',
		backend,
		retry: () => {
			if (failed) setFailed(false);
			if (backend === 'failed') void backendRead.refetch();
		},
	};
}
