import { skipToken } from '@reduxjs/toolkit/query/react';
import { useMemo } from 'react';

import { PRACTICE_TEXTS } from '@/constants/practiceTexts';
import { useArticleFill } from '@/hooks/useArticleFill';
import { useDrillLessons } from '@/hooks/useDrillLessons';
import { useLanguage } from '@/hooks/useLanguage';
import { useTextFill } from '@/hooks/useTextFill';
import type { GrowRun } from '@/hooks/useTypingSession';
import type { Language } from '@/i18n/types';
import {
	mapArticleDetailToTypingText,
	mapDrillLessonToSegments,
	mapPassageToTypingText,
	mapQuoteToTypingText,
} from '@/mappers/typingTextMapper';
import { useGetArticleDetailQuery } from '@/store/api/articleEndpoints';
import {
	useGetPassageQuery,
	useGetPassagesPageQuery,
} from '@/store/api/passageEndpoints';
import { useGetQuoteQuery } from '@/store/api/quoteEndpoints';
import type { DrillLesson } from '@/types/drillTypes';
import type { LengthChoice, ParagraphCount } from '@/types/localStorageTypes';
import type { ArticleText, TextSegment, TypingText } from '@/types/typingTypes';
import {
	nextInWork,
	WORK_PAGE_SIZE,
	workPageAfter,
} from '@/utils/typing/passageOrder';
import {
	drillText,
	growTimedDrill,
	timedDrillText,
} from '@/utils/typing/drills';
import {
	growTimedPractice,
	practiceWordsText,
	timedPracticeText,
} from '@/utils/typing/practiceRun';
import { paragraphRun } from '@/utils/typing/paragraphRun';
import {
	type ChosenRequest,
	type DrillTest,
	isArticleId,
	type PassageKind,
	type PracticeLength,
} from '@/utils/typing/typingQuery';

/**
 * What Next goes to after a run (plan 11e, 11g, 11g-2): the run's articles
 * from where it stopped (none left: random ones), a Practice text not seen
 * yet (on a Practice text), a random quote (on a quote, 12.5b), or the
 * work's next passage of a prose passage or a poem, `null` for a random
 * one of the kind (12.5c: after the work's last, or with a search), or a
 * drill's next lesson, `null` while it isn't known yet (12.5e), or after a
 * random test a new one of the same lesson, its seed to pick (12.5f).
 */
export type NextText =
	| { type: 'article'; ids: readonly string[]; from: number }
	| { type: 'practice'; length?: PracticeLength }
	| { type: 'quote' }
	| { type: PassageKind; id: string | null }
	| { type: 'drill'; id: string | null; test: DrillTest | null };

/** What the typing page has to show in the text's place (plan 11d). */
export type TypingContent =
	/**
	 * A text to type: its segments, the texts it's from (the run's articles,
	 * or its quote or passage; none for Practice or a drill), what's next;
	 * for a drill's timed test (12.5g), its time limit and how its text
	 * grows.
	 */
	| {
			status: 'ready';
			segments: readonly TextSegment[];
			texts: readonly TypingText[];
			next: NextText;
			timeLimitMs?: number;
			grow?: GrowRun;
	  }
	/** An article, a quote, a passage or a drill lesson on its way. */
	| { status: 'loading' }
	/**
	 * No such article, quote, passage or lesson (or one of the other kind: a
	 * poem under Prose), or one with nothing to type.
	 */
	| { status: 'notFound' }
	/** No text of the kind holds the search (plan 11g-3b). */
	| { status: 'noMatch' }
	/**
	 * No quote or passage of the kind has the length chosen (plan 12.5d;
	 * owner: 3a), with no search (with one, it's "no match").
	 */
	| { status: 'noLength' }
	/** The request failed; `retry` asks again. */
	| { status: 'failed'; retry: () => void };

/** How much to type, beyond what the address says (plan 11e). */
export interface TypingContentOptions {
	/** How many paragraphs a run of articles takes (the setting). */
	paragraphs: ParagraphCount;
	/** The address's search (`readSearch`, 11g-3b): random articles match it. */
	search: string | null;
	/**
	 * The length chosen for quotes and passages (the setting, 12.5d): a
	 * random one has it; one the address names is typed as it is.
	 */
	lengthBand: LengthChoice;
}

/** The address's articles, read by id. */
type ListedArticles =
	| { status: 'ready'; texts: readonly ArticleText[] }
	| { status: 'loading' }
	| { status: 'notFound' }
	| { status: 'failed'; retry: () => void };

/** No article listed: one array for every render. */
const NO_IDS: readonly string[] = [];

/**
 * Each drill lesson's segments, by its text (plan 12.5e): one array per
 * text, whatever language its list came in. A lesson's keys are the same
 * in every language, only its title changes, so a language switch keeps
 * its run (the run starts again on a new array), the backend's lessons
 * included, which come in a new list.
 */
const LESSON_SEGMENTS = new Map<string, readonly TextSegment[]>();

/**
 * A drill lesson's segments, the same array for the same text.
 *
 * @param lesson - The lesson.
 * @returns Its segments (`mapDrillLessonToSegments`).
 */
function lessonSegments(lesson: DrillLesson): readonly TextSegment[] {
	const key = JSON.stringify(lesson.paragraphs);
	let segments = LESSON_SEGMENTS.get(key);
	if (!segments) {
		segments = mapDrillLessonToSegments(lesson);
		LESSON_SEGMENTS.set(key, segments);
	}
	return segments;
}

/**
 * Whether a failed request's answer was a 404 (the backend's
 * `ARTICLE_NOT_FOUND`).
 *
 * @param error - RTK Query's error.
 * @returns `true` for a 404.
 */
function isNotFound(error: unknown): boolean {
	return (
		typeof error === 'object' &&
		error !== null &&
		'status' in error &&
		error.status === 404
	);
}

/**
 * Reads the address's articles by id, in the page's language (plan 11d,
 * 11g-2). A run lists four at most (`MAX_RUN_ARTICLES`), so there are four
 * reads, the ones not listed skipped: a hook is called the same way every
 * render. Each is cached per id and language (`getArticleDetail`), the
 * random ones too, put there as they come (`useArticleFill`). `currentData`,
 * not `data`: after a language switch, `data` would still hold the old
 * language's article while the new one loads, and a run would start on
 * it; this way the page says it's loading. The texts are made once per
 * answer (`useMemo`): the run starts again on a new array.
 *
 * @param ids - The address's articles, up to four.
 * @param lang - The page's language.
 * @returns The articles as texts, in order, once all are in; or loading,
 *   not found (a 404 for one of them) or failed (anything else).
 */
function useListedArticles(
	ids: readonly string[],
	lang: Language
): ListedArticles {
	const first = useGetArticleDetailQuery(
		ids[0] ? { id: ids[0], lang } : skipToken
	);
	const second = useGetArticleDetailQuery(
		ids[1] ? { id: ids[1], lang } : skipToken
	);
	const third = useGetArticleDetailQuery(
		ids[2] ? { id: ids[2], lang } : skipToken
	);
	const fourth = useGetArticleDetailQuery(
		ids[3] ? { id: ids[3], lang } : skipToken
	);
	const reads = [first, second, third, fourth].slice(0, ids.length);

	const one = first.currentData;
	const two = second.currentData;
	const three = third.currentData;
	const four = fourth.currentData;
	const count = ids.length;
	const texts = useMemo(() => {
		const answers = [one, two, three, four]
			.slice(0, count)
			.filter((answer) => answer !== undefined);
		// all in, or none yet
		return answers.length === count
			? answers.map(mapArticleDetailToTypingText)
			: null;
	}, [one, two, three, four, count]);

	const failed = reads.find((read) => read.isError && !read.isFetching);
	if (failed) {
		if (isNotFound(failed.error)) return { status: 'notFound' };
		return {
			status: 'failed',
			retry: () => {
				for (const read of reads) if (read.isError) void read.refetch();
			},
		};
	}
	return texts ? { status: 'ready', texts } : { status: 'loading' };
}

/**
 * The text the typing page's address asks for (plan 11d, 11e, 11g, 11g-2),
 * in the page's language: a Practice text at once, by its number (one
 * that is none is "not found"), or a run of articles' paragraphs:
 * `paragraphs` of them, in order, from the address's `from` in the first
 * article it lists, then on into the next (`paragraphRun`). What the
 * listed articles can't give (none listed, or past the last one's end) is
 * filled with random ones, written into the address (`useArticleFill`);
 * meanwhile the page says it's loading. The run is made once per answer,
 * start and count (`useMemo`): the run starts again on a new array, so the
 * same text must be the same array at every render.
 *
 * "Not found": a 404 for a listed article, or a first article with
 * nothing to type, or no article at all; with a search (11g-3b), no
 * article at all is "no match", as is a Practice search none holds. Next
 * goes on from where the run stopped: the listed articles' next paragraph,
 * then random ones.
 *
 * A quote (12.5b): one a run (owner, 12.5b: 2a), read by its id with no
 * language (it's in one: 1a, so a language switch keeps it, the same
 * array), or, with none, a random one written in (`useTextFill`);
 * credited to its author and work; Next a random one. "Not found" for a
 * 404, or no quote at all; "no match" with a search and none.
 *
 * A prose passage or a poem (12.5c; owner: 1b, two kinds), the same way:
 * one a run, by its id, a poem line by line (`mapPassageToTypingText`); a
 * passage of the other kind is "not found" (a poem's id under Prose). Next
 * is the work's next passage (owner, 12.5c: 2a), found in the page of the
 * work's list that holds the next position (`workPageAfter`), asked in the
 * work's own language as soon as the passage is shown, so it's there by
 * the finish; a random one of the kind after the work's last, while the
 * list is on its way or if it fails, and with a search (another match:
 * the next passage may not hold it; the list isn't asked then) or a
 * length chosen (12.5d, the same way). A random one has that length
 * (owner, 12.5d: 2b, from the next text: one the address names is typed
 * as it is); none of it is `noLength` (with a search, `noMatch`).
 *
 * A drill lesson (12.5e, D23), typed as written (a random test of it is
 * 12.5f's and 12.5g's: until then, the lesson as written): found in the
 * lessons' list (`useDrillLessons`), the twenty built in, then the
 * backend's. A built-in one waits only for the twenty's file; a backend
 * one, for the backend's list too (loading, failed with its retry), and
 * "not found" when it isn't there; a number past the twenty is "not
 * found" at once. Next is the next lesson, and after the last, lesson 1
 * (owner, 12.5e: 4a); after the twenty's last, none while the backend's
 * list is on its way (its first comes next). No credit: the page's line
 * says what Drills is. A language switch keeps its run (`lessonSegments`).
 *
 * A random test of so many chunks (12.5f; owner: 1a, 2a, 3a): the lesson's
 * keys drawn from the address's seed (`drillText`), one line, a space
 * between chunks (no line's end to type); the same seed, the same test, in
 * every language, so a language switch keeps its run too (its segments
 * made once per lesson's keys, seed and count). Next is a new test of the
 * same lesson, the same length, its seed to pick (2a).
 *
 * A timed test (12.5g): the seed's test as long as it starts
 * (`timedDrillText`), its time limit, and how it grows as it's typed
 * (`growTimedDrill`), for the page to give the run; Next the same way.
 *
 * @param request - What the address asks for, its text chosen
 *   (`useChosenText`).
 * @param options - The paragraphs a run takes, and the search.
 * @returns What to show, e.g. `{ status: 'ready', segments, texts, next }`.
 */
export function useTypingContent(
	request: ChosenRequest,
	{ paragraphs, search, lengthBand }: TypingContentOptions
): TypingContent {
	const language = useLanguage();
	const drill = request.type === 'drill' ? request : null;
	const drills = useDrillLessons(drill !== null);
	// a random test, of so many chunks (12.5f) or timed (12.5g): its text
	// from the lesson's keys and the seed, made once for them, the same
	// whatever language the lesson's list came in
	const randomTest = drill?.test ?? null;
	const tested = randomTest
		? drills.lessons.find(({ id }) => id === drill?.id)
		: undefined;
	const testKeys = tested?.keys ?? null;
	const testNewKeys = tested?.newKeys ?? null;
	const testSeed = randomTest?.seed ?? null;
	const testCount =
		randomTest?.length.type === 'chunks' ? randomTest.length.count : null;
	const testSeconds =
		randomTest?.length.type === 'time' ? randomTest.length.seconds : null;
	const testSegments = useMemo((): readonly TextSegment[] | null => {
		if (testKeys === null || testNewKeys === null || testSeed === null) {
			return null;
		}
		const keys = { keys: testKeys, newKeys: testNewKeys };
		let text: string;
		if (testCount !== null) text = drillText(keys, testSeed, testCount);
		else if (testSeconds !== null) text = timedDrillText(keys, testSeed);
		else return null;
		return text === '' ? [] : [{ text, breakAfter: 'end' }];
	}, [testKeys, testNewKeys, testSeed, testCount, testSeconds]);
	// a timed test's text grows as it's typed, the seed's stream drawn on
	const testGrow = useMemo((): GrowRun | undefined => {
		if (testKeys === null || testNewKeys === null || testSeed === null) {
			return undefined;
		}
		if (testSeconds === null) return undefined;
		const keys = { keys: testKeys, newKeys: testNewKeys };
		return (run) => growTimedDrill(run, keys, testSeed);
	}, [testKeys, testNewKeys, testSeed, testSeconds]);
	// a Practice test (12.13e): so many words of the texts from the one
	// chosen on, or those texts timed, growing as they're typed; made once
	// for the text, the length and the language
	const practice = request.type === 'practice' ? request : null;
	const practiceId = practice?.id ?? null;
	const practiceCount =
		practice?.length?.type === 'words' ? practice.length.count : null;
	const practiceSeconds =
		practice?.length?.type === 'time' ? practice.length.seconds : null;
	const practiceSegments = useMemo((): readonly TextSegment[] | null => {
		if (practiceId === null) return null;
		let text: string;
		if (practiceCount !== null) {
			text = practiceWordsText(practiceId, language, practiceCount);
		} else if (practiceSeconds !== null) {
			text = timedPracticeText(practiceId, language);
		} else {
			return null;
		}
		return text === '' ? [] : [{ text, breakAfter: 'end' }];
	}, [practiceId, practiceCount, practiceSeconds, language]);
	const practiceGrow = useMemo((): GrowRun | undefined => {
		if (practiceId === null || practiceSeconds === null) return undefined;
		return (run) => growTimedPractice(run, practiceId, language);
	}, [practiceId, practiceSeconds, language]);
	const ids = request.type === 'article' ? request.ids : NO_IDS;
	const from = request.type === 'article' ? request.from : 1;
	const listed = useListedArticles(ids, language);
	const listedTexts = listed.status === 'ready' ? listed.texts : null;
	const run = useMemo(
		() => (listedTexts ? paragraphRun(listedTexts, from, paragraphs) : null),
		[listedTexts, from, paragraphs]
	);
	// a quote, a prose passage or a poem by its id (each in one language:
	// none asked for), or a random one written in
	const one =
		request.type === 'quote' ||
		request.type === 'prose' ||
		request.type === 'poem'
			? request
			: null;
	const quoteRead = useGetQuoteQuery(
		one?.type === 'quote' && one.id ? one.id : skipToken
	);
	const passageRead = useGetPassageQuery(
		one && one.type !== 'quote' && one.id ? one.id : skipToken
	);
	const quoteData = quoteRead.currentData;
	const passageData = passageRead.currentData;
	// the passage, if it's of the kind asked: a poem is no prose passage
	const passage =
		passageData && passageData.form === one?.type ? passageData : undefined;
	const oneTexts = useMemo(() => {
		if (quoteData) return [mapQuoteToTypingText(quoteData)];
		return passage ? [mapPassageToTypingText(passage)] : null;
	}, [quoteData, passage]);
	// the length a random one must have (owner, 12.5d: 2b, from the next
	// text): none for Any
	const band = lengthBand === 'any' ? null : lengthBand;
	const oneFill = useTextFill(
		one ? { kind: one.type, id: one.id, search, lengthBand: band } : null
	);
	// the work's next passage (owner, 12.5c: 2a), from the page of its list
	// that holds it, in the work's language; none asked with a search or a
	// length (12.5d): Next is then another of them, the next passage maybe
	// not one
	const workRead = useGetPassagesPageQuery(
		passage && search === null && band === null
			? {
					page: workPageAfter(passage.position),
					limit: WORK_PAGE_SIZE,
					lang: passage.lang,
					workId: passage.workId,
				}
			: skipToken
	);
	const workPage = workRead.currentData;
	const nextId =
		passage && workPage
			? nextInWork(workPage.passages, passage.position)
			: null;
	const fill = useArticleFill(
		request.type === 'article' && run
			? {
					ids,
					from,
					missing: run.missing,
					taken: run.taken.map(({ id }) => id),
					search,
				}
			: null
	);

	if (request.type === 'practice') {
		const practiceText = PRACTICE_TEXTS.find(({ id }) => id === request.id);
		if (!practiceText) return { status: 'notFound' };
		// a test's Next is a new text of the same length (as a drill's)
		const { length } = request;
		const next: NextText = length
			? { type: 'practice', length }
			: { type: 'practice' };
		if (length && practiceSegments) {
			if (length.type === 'time' && practiceGrow) {
				return {
					status: 'ready',
					segments: practiceSegments,
					texts: [],
					next,
					timeLimitMs: length.seconds * 1000,
					grow: practiceGrow,
				};
			}
			return { status: 'ready', segments: practiceSegments, texts: [], next };
		}
		return {
			status: 'ready',
			segments: practiceText.segments[language],
			texts: [],
			next,
		};
	}
	if (request.type === 'notFound') return { status: 'notFound' };
	if (request.type === 'noMatch') return { status: 'noMatch' };

	if (drill) {
		if (drills.builtIn === 'failed') {
			return { status: 'failed', retry: drills.retry };
		}
		if (drills.builtIn === 'loading') return { status: 'loading' };
		const { lessons, backend } = drills;
		const index = lessons.findIndex(({ id }) => id === drill.id);
		if (index === -1) {
			// a backend lesson's id (every one a UUID, handoff §22) waits for
			// its list; a number past the twenty is none at once
			if (isArticleId(drill.id) && backend === 'loading') {
				return { status: 'loading' };
			}
			if (isArticleId(drill.id) && backend === 'failed') {
				return { status: 'failed', retry: drills.retry };
			}
			return { status: 'notFound' };
		}
		const lesson = lessons[index];
		if (randomTest && testSegments) {
			// a lesson with no letter or digit has no random test
			if (testSegments.length === 0) return { status: 'notFound' };
			// a new test of the same lesson, its length kept (owner, 12.5f: 2a)
			const next: NextText = {
				type: 'drill',
				id: lesson.id,
				test: { length: randomTest.length, seed: null },
			};
			if (testSeconds !== null && testGrow) {
				return {
					status: 'ready',
					segments: testSegments,
					texts: [],
					next,
					timeLimitMs: testSeconds * 1000,
					grow: testGrow,
				};
			}
			return { status: 'ready', segments: testSegments, texts: [], next };
		}
		if (lesson.paragraphs.length === 0) return { status: 'notFound' };
		// the next lesson; after the last, lesson 1 (owner, 12.5e: 4a); none
		// known yet while the backend's are on their way
		const following =
			lessons[index + 1]?.id ?? (backend === 'loading' ? null : lessons[0].id);
		return {
			status: 'ready',
			segments: lessonSegments(lesson),
			texts: [],
			next: { type: 'drill', id: following, test: null },
		};
	}

	if (one) {
		// none named: a random one on its way into the address
		if (one.id === null) {
			if (oneFill.status === 'failed') return oneFill;
			if (oneFill.status === 'none') {
				if (search !== null) return { status: 'noMatch' };
				return { status: band === null ? 'notFound' : 'noLength' };
			}
			return { status: 'loading' };
		}
		const read = one.type === 'quote' ? quoteRead : passageRead;
		if (read.isError && !read.isFetching) {
			if (isNotFound(read.error)) return { status: 'notFound' };
			return { status: 'failed', retry: () => void read.refetch() };
		}
		// a passage of the other kind: no such prose passage, or no such poem
		if (passageData && !passage) return { status: 'notFound' };
		if (!oneTexts) return { status: 'loading' };
		return {
			status: 'ready',
			segments: oneTexts[0].segments,
			texts: oneTexts,
			next:
				one.type === 'quote'
					? { type: 'quote' }
					: { type: one.type, id: nextId },
		};
	}

	if (listed.status === 'failed') return listed;
	if (listed.status === 'notFound') return { status: 'notFound' };
	if (listed.status === 'loading' || !run) return { status: 'loading' };
	// the address's first article gives nothing to type: no such text
	if (ids.length > 0 && run.taken[0]?.id !== ids[0]) {
		return { status: 'notFound' };
	}
	if (fill.status === 'failed') return fill;
	if (fill.status === 'filling') return { status: 'loading' };
	// no article at all to type: none matches the search, or none at all
	if (run.segments.length === 0) {
		return { status: search === null ? 'notFound' : 'noMatch' };
	}

	return {
		status: 'ready',
		segments: run.segments,
		texts: run.taken,
		next: { type: 'article', ids: run.next.ids, from: run.next.from },
	};
}
