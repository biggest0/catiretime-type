import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TextStatus } from '@/components/typing/content/TextStatus';
import TypingShortcuts from '@/components/typing/shortcuts/TypingShortcuts';
import TypingPractice from '@/components/typing/TypingPractice';
import DrillOptions from '@/components/typing/toolbar/DrillOptions';
import TestLengthChoices from '@/components/typing/toolbar/TestLengthChoices';
import LengthBandChoice from '@/components/typing/toolbar/LengthBandChoice';
import ParagraphsChoice from '@/components/typing/toolbar/ParagraphsChoice';
import TextChoices, {
	type ShownKind,
} from '@/components/typing/toolbar/TextChoices';
import type { NextAction } from '@/components/typing/toolbar/TypingToolbar';
import { Button } from '@/components/ui/Button';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguage } from '@/hooks/useLanguage';
import { useChosenText } from '@/hooks/useChosenText';
import { useDrillLessons } from '@/hooks/useDrillLessons';
import { useStableText } from '@/hooks/useStableText';
import type { OneTextKind } from '@/hooks/useTextFill';
import { type NextText, useTypingContent } from '@/hooks/useTypingContent';
import { localePath } from '@/i18n/languageAddress';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import { rememberedFields, rememberedTest } from '@/utils/typing/drillSetting';
import {
	rememberedPracticeFields,
	rememberedPracticeLength,
} from '@/utils/typing/practiceSetting';
import {
	articleQuery,
	type DrillTest,
	drillQuery,
	passageQuery,
	type PracticeLength,
	practiceQuery,
	quoteQuery,
	readSearch,
	readTextRequest,
} from '@/utils/typing/typingQuery';

/**
 * What the text's place says for each kind, in its own words (plan 11d,
 * 11g-3b; a quote's, 12.5b; a passage's and a poem's, 12.5c; a drill
 * lesson's, 12.5e, which has no search): on its way (a Practice text never
 * is), not found, no match for the search, failed.
 */
const STATUS_TEXT = {
	practice: {
		loading: 'TYPING.ARTICLE_LOADING',
		notFound: 'TYPING.TEXT_NOT_FOUND',
		noMatch: 'TYPING.NO_MATCH_PRACTICE',
		failed: 'TYPING.ARTICLE_LOAD_ERROR',
	},
	article: {
		loading: 'TYPING.ARTICLE_LOADING',
		notFound: 'TYPING.ARTICLE_NOT_FOUND',
		noMatch: 'TYPING.NO_MATCH_ARTICLE',
		failed: 'TYPING.ARTICLE_LOAD_ERROR',
	},
	quote: {
		loading: 'TYPING.QUOTE_LOADING',
		notFound: 'TYPING.QUOTE_NOT_FOUND',
		noMatch: 'TYPING.NO_MATCH_QUOTE',
		failed: 'TYPING.QUOTE_LOAD_ERROR',
	},
	prose: {
		loading: 'TYPING.PROSE_LOADING',
		notFound: 'TYPING.PROSE_NOT_FOUND',
		noMatch: 'TYPING.NO_MATCH_PROSE',
		failed: 'TYPING.PROSE_LOAD_ERROR',
	},
	poem: {
		loading: 'TYPING.POEM_LOADING',
		notFound: 'TYPING.POEM_NOT_FOUND',
		noMatch: 'TYPING.NO_MATCH_POEM',
		failed: 'TYPING.POEM_LOAD_ERROR',
	},
	drill: {
		loading: 'TYPING.DRILL_LOADING',
		notFound: 'TYPING.DRILL_NOT_FOUND',
		failed: 'TYPING.DRILL_LOAD_ERROR',
	},
} as const satisfies Record<ShownKind, Record<string, string>>;

/**
 * What the text's place says when no quote or passage of the kind has the
 * length chosen in the settings (plan 12.5d; owner: 3a).
 */
const NO_LENGTH_TEXT = {
	quote: 'TYPING.NO_LENGTH_QUOTE',
	prose: 'TYPING.NO_LENGTH_PROSE',
	poem: 'TYPING.NO_LENGTH_POEM',
} as const satisfies Record<OneTextKind, string>;

/**
 * The home page, the typing page (plan D21, 9.3d). Its address says what
 * to type (11d, 11g): a Practice text, one of the twenty built into the
 * app (`/?kind=practice&id=7`; a bare address, or anything the page can't
 * load yet, picks one this tab hasn't shown and writes its number in:
 * `useChosenText`; owner, 11g), or a run of articles' paragraphs
 * (`/?kind=article&id=A,B`, as many as the Paragraphs setting says from
 * the address's `from` in the first, then on into the next: 11e, 11g-2;
 * loaded from the backend in the page's language and credited under the
 * text, "From Çatire Time"). What the listed articles can't give (none
 * listed, or past the last one's end) comes from random articles this tab
 * hasn't shown, written into the address (`useArticleFill`, 11g-2). In the
 * page's language either way (another language, another run). Next, under
 * the results, goes on from where the run stopped (the articles' next
 * paragraph, then random ones), or on a Practice text to another not seen
 * yet. A language switch mid-run starts the run again in the new
 * language; after the finish, the results stay, and Restart or Next gives
 * the new language (owner, 11h: 1b, 2a; `useStableText`). While an article
 * loads, if a text isn't found, or if loading fails, a message takes the
 * text's place (`TextStatus`; owner, 11d: 1a, 2a, 3a; a failure also
 * offers a Practice text, which needs no server: owner, 11g-2: 2b), and
 * the page stays: it's the home page, searchable, `PageMeta` unchanged
 * (the query isn't part of its search address).
 *
 * The run is typed with the saved typing settings (9.3f; a change, here or
 * in another tab, starts a new run, unless the run is finished: 10c) and
 * drawn with the display ones (10d: a change never starts a new run). The
 * text is the page (owner, 9.3d): its title is for screen readers only,
 * and the text spans the page's width, as the header does (owner, after
 * 11g-3b: "increase it to the width of the entire body"; it was a 48rem
 * column, 9.3d), centred from tablet width in the room under the text's
 * line. On a phone it stays near the top, where the keyboard leaves room.
 * The row of choices (`TextChoices`, 11g-3a) is in the header's bar, under the
 * brand row (owner, 0.7.1): the kind of text on the left (a dropdown: Practice,
 * News, Quotes, Prose, Poems), the search, and the settings' gear on the right
 * (owner, 10a); what the kind is, or the article's credit, in a line at the top
 * of the page, right under the header. Under the text, Restart, then New Text
 * (another text of the kind, the search kept) until the finish and Next after
 * it (owner, 0.7.1). **The search** (`?q=…`, 11g-3b) searches the kind shown: a
 * Practice text holding it, picked in the app (`useChosenText`), or a random
 * article matching it, from the backend (`useArticleFill`); it stays in the
 * address through Next, New Text and a change of kind, and once its text comes,
 * focus goes there (owner, 11g: 3a). With none matching, "No article matches
 * “C++”." and "Clear the search" (4a).
 *
 * **Drills** (12.5e; owner, 2026-12-30: 1a, 2a, 3a, 4a): a lesson typed as
 * written (`/?kind=drill&id=7`; none named: lesson 1, written in by
 * `useChosenText`), chosen in its own dropdown in the search's place
 * (`DrillOptions`: a drill has no search, so choosing Drills leaves the
 * search behind); New Text and Next both go to the next lesson, and after
 * the last back to lesson 1. The lessons come from `useDrillLessons`: the
 * twenty built in, their file loaded only now, then the backend's. **A
 * random test** (12.5f; owner: 1a, 2a, 3a): 10, 25, 50 or 100 chunks of
 * the lesson's keys, chosen in the toolbar (`DrillLengthChoices`, 12.13c:
 * As written, Chunks, Seconds; the text's line's dropdown until then), its
 * seed written in (`useChosenText`); Restart the same test, New Text and
 * Next a new one of the same lesson; another lesson keeps the length. **A
 * timed test** (12.5g; owner: 1a, 2a): 15, 30, 60 or 120 seconds, its
 * limit one of the run's settings and its text growing (the content's
 * `timeLimitMs` and `grow`), the time left under the text. **The last
 * choice is remembered** (12.5h; owner: 1a, 2a): a pick in the toolbar
 * saves it (`rememberedFields`), and Drills chosen opens lesson 1 with it
 * (`rememberedTest`); an address with another test changes nothing saved.
 *
 * @returns The home page.
 */
export default function HomePage() {
	const { t } = useTranslation();
	const language = useLanguage();
	const [params] = useSearchParams();
	const location = useLocation();
	const search = readSearch(params);
	// whether the run on screen is finished (11h: its text then outlasts a
	// language switch)
	const [finished, setFinished] = useState(false);
	// by name: the display settings must not reach the run, where any
	// change of its settings starts it again; they go to the drawing
	const { appSetting, updateTyping } = useAppSettings();
	const {
		errorMode,
		typography,
		lineBreaks,
		paragraphsPerRun,
		lengthBand,
		caretStyle,
		smoothCaret,
		showLiveWpm,
		showLiveAccuracy,
		visibleLines,
		fontSize,
		font,
	} = appSetting.typing;
	// Practice's last pick (12.13f): a Practice text to pick with no length
	// in the address (the home page, New Text with the length off) opens
	// with it; an address naming a text is typed as it names it
	const rememberedPractice = rememberedPracticeLength(appSetting.typing);
	const addressed = readTextRequest(params);
	const request = useChosenText(
		addressed.type === 'practice' &&
			addressed.id === null &&
			!addressed.length &&
			rememberedPractice
			? { ...addressed, length: rememberedPractice }
			: addressed,
		search
	);
	// a Practice test's length, kept by New Text, Next and the search
	// (12.13e); none for the whole text or another kind
	const practiceLength =
		request.type === 'practice' || request.type === 'noMatch'
			? (request.length ?? null)
			: null;
	// the kind asked for: the row shows it, and "not found" uses its words
	const kind: ShownKind =
		request.type === 'notFound' || request.type === 'noMatch'
			? request.kind
			: request.type;
	// the lessons, for Drills' dropdown (the content finds its own in them)
	const drills = useDrillLessons(kind === 'drill');
	const asked = useTypingContent(request, {
		paragraphs: paragraphsPerRun,
		search,
		lengthBand,
	});
	// a finished run keeps its text through a language switch (owner, 11h:
	// 2a): the same text asked for (the request, the count and the
	// search), whatever its language
	const content = useStableText(
		asked,
		JSON.stringify([request, paragraphsPerRun, search]),
		finished
	);

	// where focus goes once the next text comes: into the text after a
	// search (owner, 11g: 3a), back on New Text after it (0.7.1: the run,
	// New Text with it, leaves the page while an article loads). Kept from
	// the entry it was asked on until the first text shown on another one
	const [focusAfter, setFocusAfter] = useState<{
		from: string;
		target: 'text' | 'newText';
	} | null>(null);
	const left = focusAfter !== null && focusAfter.from !== location.key;
	const focusTarget =
		left && content.status === 'ready' ? focusAfter.target : null;
	// once it's there, or none came (no match, not found, failed), nothing
	// more waits
	useEffect(() => {
		if (left && content.status !== 'loading') setFocusAfter(null);
	}, [left, content.status]);

	/**
	 * What Next does for what comes next: a link to its address (the run's
	 * articles from where it stopped, none listed for random ones; Practice
	 * with no number, where the page picks one not seen yet; a random
	 * quote; the work's next passage, or a random one of the kind: 12.5c;
	 * a drill's next lesson, 12.5e), so Back returns.
	 *
	 * @param next - What comes next.
	 * @returns Next's action; none for a drill whose next lesson isn't
	 *   known yet.
	 */
	const nextAction = (next: NextText): NextAction | undefined => {
		// the search kept: another match
		let query: string;
		switch (next.type) {
			case 'drill':
				if (next.id === null) return undefined;
				query = drillQuery(next.id, next.test);
				break;
			case 'article':
				query = articleQuery(next.ids, next.from, search);
				break;
			case 'quote':
				query = quoteQuery(undefined, search);
				break;
			case 'prose':
			case 'poem':
				query = passageQuery(next.type, next.id ?? undefined, search);
				break;
			default:
				// a new text, a test's length kept (12.13e)
				query = practiceQuery(undefined, search, next.length ?? null);
		}
		return {
			to: { pathname: localePath(PAGE_ROUTES.HOME, language), search: query },
		};
	};

	/**
	 * A kind's address: one of its texts, picked (Practice: one not seen
	 * yet), random (News, Quotes, Prose, Poems) or lesson 1 (Drills, which
	 * has no search, typed as it was last: 12.5h), in the page's language,
	 * matching a search.
	 *
	 * @param shown - The kind.
	 * @param withSearch - The search to keep, or `null` for none.
	 * @returns Its address, e.g.
	 *   `{ pathname: '/', search: '?kind=article&q=cat' }`.
	 */
	const kindAddress = (shown: ShownKind, withSearch: string | null) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search:
			shown === 'practice'
				? practiceQuery(
						undefined,
						withSearch,
						// the length shown, or from another kind the last one
						// picked (12.13f)
						kind === 'practice' ? practiceLength : rememberedPractice
					)
				: shown === 'quote'
					? quoteQuery(undefined, withSearch)
					: shown === 'prose' || shown === 'poem'
						? passageQuery(shown, undefined, withSearch)
						: shown === 'drill'
							? drillQuery(null, rememberedTest(appSetting.typing))
							: articleQuery([], 1, withSearch),
	});

	// the drill's test, if it's typed as one (12.5f)
	const drillTest = request.type === 'drill' ? request.test : null;

	/**
	 * The Practice text shown as a test of that length (12.13e), or whole.
	 *
	 * @param length - The test's length, or `null` for the whole text.
	 * @returns Its address, e.g.
	 *   `{ pathname: '/', search: '?kind=practice&id=7&words=25' }`.
	 */
	const practiceAddress = (length: PracticeLength | null) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search: practiceQuery(
			request.type === 'practice' ? request.id : undefined,
			search,
			length
		),
	});

	/**
	 * A drill lesson's address (12.5e): as written, or, during a random test,
	 * the same test's length, its seed to pick (owner, 12.5f: 3a).
	 *
	 * @param id - The lesson's id.
	 * @returns Its address, e.g. `{ pathname: '/', search: '?kind=drill&id=7' }`.
	 */
	const lessonAddress = (id: string) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search: drillQuery(
			id,
			drillTest && { length: drillTest.length, seed: null }
		),
	});

	/**
	 * The drill's lesson typed another way (12.5f): as written, or a random
	 * test of it, its seed to pick.
	 *
	 * @param test - The test, or `null` for the lesson as written.
	 * @returns Its address, e.g.
	 *   `{ pathname: '/', search: '?kind=drill&id=7&chunks=25' }`.
	 */
	const testAddress = (test: DrillTest | null) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search: drillQuery(request.type === 'drill' ? request.id : null, test),
	});

	// what comes after the text: Next's link, and on a drill New Text's too
	// (owner, 12.5e: 3a, the next lesson)
	const next =
		content.status === 'ready' ? nextAction(content.next) : undefined;
	const newText = kind === 'drill' ? next?.to : kindAddress(kind, search);

	// a kind the length applies to (12.5d), its length not Any: the way back
	// to Any is offered when nothing of that length comes
	const lengthKind =
		kind === 'quote' || kind === 'prose' || kind === 'poem' ? kind : null;
	const anyLength =
		lengthKind !== null && lengthBand !== 'any' ? (
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="mt-2"
				onClick={() => {
					// the setting the dialog holds: the next text of any length
					updateTyping({ lengthBand: 'any' });
					focusPageStart();
				}}
			>
				{t('TYPING.LENGTH_ANY_ACTION')}
			</Button>
		) : null;

	/**
	 * Try Again's click: ask again, then focus the page's start (the button
	 * goes).
	 */
	const retry = () => {
		if (content.status === 'failed') content.retry();
		focusPageStart();
	};

	return (
		// from md, the room <main> has between the header and the footer
		// (flex-1: the page as tall as the window, header to footer, owner,
		// 12.5j-4; the window less the header's clearance until then, the
		// footer under the fold), no less than its own height, then it
		// scrolls (2a); 8 px under the header's bar, so the text's line sits
		// just below the choices ("the description should be closer under
		// the control bar", owner, 12.5j-2; 24 px until then), 24 px at the
		// bottom
		<section className="pt-2 pb-6 md:flex md:flex-1 md:flex-col">
			{/* no description: PageMeta uses the home description by default */}
			<PageMeta title={t('SEO.HOME.TITLE')} />
			<h1 className="sr-only">{t('SEO.HOME.TITLE')}</h1>
			{/* the page's width, as the header's (owner, after 11g-3b) */}
			<div className="w-full md:flex md:flex-1 md:flex-col">
				{/* the row of choices: the kind, the search, the settings
				    (11g-3a, 11g-3b), drawn in the header's bar (0.7.1), and the
				    text's line here, at the page's top. The page's, not the
				    run's, so it stays while an article loads and a dialog open
				    then stays open (plan 11d) */}
				<TextChoices
					kind={kind}
					// a drill has none: another kind chosen leaves it behind
					search={kind === 'drill' ? null : search}
					addressOf={kindAddress}
					onSearch={() => setFocusAfter({ from: location.key, target: 'text' })}
					// the text's line: the run's articles' credits (0.7.1)
					credits={content.status === 'ready' ? content.texts : []}
					// a drill's lesson, in the search's place (12.5e)
					options={
						kind === 'drill' ? (
							<DrillOptions
								lessons={drills.lessons}
								lesson={request.type === 'drill' ? request.id : null}
								addressOf={lessonAddress}
							/>
						) : undefined
					}
					// each kind's own, in the toolbar (owner, 12.13): News' paragraphs;
					// the length of quotes, prose and poems, a pick a new text at
					// once; how a drill's lesson is typed (12.13c; 12.5f's dropdown
					// in the text's line until then)
					choices={
						kind === 'article' ? (
							<ParagraphsChoice />
						) : lengthKind !== null ? (
							<LengthBandChoice newText={kindAddress(lengthKind, search)} />
						) : request.type === 'drill' ? (
							<TestLengthChoices
								count="chunks"
								length={drillTest?.length ?? null}
								addressOf={(length) =>
									testAddress(length && { length, seed: null })
								}
								// remembered: Drills opens with it next time (12.5h)
								onChoose={(length) => updateTyping(rememberedFields(length))}
							/>
						) : kind === 'practice' ? (
							// Words and Seconds (owner, 12.13e)
							<TestLengthChoices
								count="words"
								length={practiceLength}
								addressOf={practiceAddress}
								// remembered: Practice opens with it next time (12.13f)
								onChoose={(length) =>
									updateTyping(rememberedPracticeFields(length))
								}
							/>
						) : undefined
					}
				/>
				{/* from md, the run in the middle of the room under the line */}
				<div className="md:flex md:flex-1 md:flex-col md:justify-center">
					{content.status === 'ready' ? (
						<TypingPractice
							segments={content.segments}
							// a timed test's limit (12.5g) is one of the run's settings
							options={
								content.timeLimitMs === undefined
									? { errorMode, typography, lineBreaks }
									: {
											errorMode,
											typography,
											lineBreaks,
											timeLimitMs: content.timeLimitMs,
										}
							}
							grow={content.grow}
							display={{
								caretStyle,
								smoothCaret,
								showLiveWpm,
								showLiveAccuracy,
								visibleLines,
								fontSize,
								font,
							}}
							next={next}
							newText={newText}
							onNewText={() =>
								setFocusAfter({ from: location.key, target: 'newText' })
							}
							onFinishedChange={setFinished}
							focusOnStart={focusTarget === 'text'}
							focusNewText={focusTarget === 'newText'}
							// a drill's groups are no words (owner, 12.5f)
							lengthUnit={kind === 'drill' ? 'chunks' : 'words'}
						/>
					) : (
						<TextStatus display={{ visibleLines, fontSize }}>
							{content.status === 'loading' && t(STATUS_TEXT[kind].loading)}
							{content.status === 'notFound' && (
								<p>
									{t(STATUS_TEXT[kind].notFound)}{' '}
									<Link
										to={localePath(PAGE_ROUTES.HOME, language)}
										className={TEXT_LINK}
									>
										{t('TYPING.TYPE_SOMETHING_ELSE')}
									</Link>
								</p>
							)}
							{content.status === 'noMatch' && kind !== 'drill' && (
								<>
									<p>
										{t(STATUS_TEXT[kind].noMatch, { search: search ?? '' })}{' '}
										<Link to={kindAddress(kind, null)} className={TEXT_LINK}>
											{t('TYPING.SEARCH_CLEAR')}
										</Link>
									</p>
									{/* the length may be why too (12.5d) */}
									{anyLength}
								</>
							)}
							{content.status === 'noLength' && lengthKind !== null && (
								<>
									<p>{t(NO_LENGTH_TEXT[lengthKind])}</p>
									{anyLength}
								</>
							)}
							{content.status === 'failed' && (
								<SectionErrorMessage
									message={
										<>
											{t(STATUS_TEXT[kind].failed)}{' '}
											{/* built into the app: no server needed (2b) */}
											<Link
												to={{
													pathname: localePath(PAGE_ROUTES.HOME, language),
													search: practiceQuery(),
												}}
												className={TEXT_LINK}
											>
												{t('TYPING.TYPE_PRACTICE')}
											</Link>
										</>
									}
									onRetry={retry}
								/>
							)}
						</TextStatus>
					)}
				</div>
				{/* the keyboard shortcuts, at the bottom of the room under the
				    run, from md (owner, 12.11) */}
				<TypingShortcuts />
			</div>
		</section>
	);
}
