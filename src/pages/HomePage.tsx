import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TextStatus } from '@/components/typing/content/TextStatus';
import TypingPractice from '@/components/typing/TypingPractice';
import TextChoices, {
	type ShownKind,
} from '@/components/typing/toolbar/TextChoices';
import type { NextAction } from '@/components/typing/toolbar/TypingToolbar';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguage } from '@/hooks/useLanguage';
import { useChosenText } from '@/hooks/useChosenText';
import { useStableText } from '@/hooks/useStableText';
import { type NextText, useTypingContent } from '@/hooks/useTypingContent';
import { localePath } from '@/i18n/languageAddress';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import {
	articleQuery,
	practiceQuery,
	readTextRequest,
} from '@/utils/typing/typingQuery';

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
 * and the text sits in a 48rem column (about 80 to 90 characters a line
 * at the usual 20 px, 55 to 78 at the bigger sizes: plan 10f; WCAG 1.4.8
 * suggests 80), centred in the screen from tablet width. On a phone it
 * stays near the top, where the keyboard leaves room. Above the text, the
 * row of choices (`TextChoices`, 11g-3a): the kind of text on the left (a
 * dropdown: Practice, News), New Text and the settings' gear on the right
 * (owner, 10a), what the kind is in a line under it.
 *
 * @returns The home page.
 */
export default function HomePage() {
	const { t } = useTranslation();
	const language = useLanguage();
	const [params] = useSearchParams();
	// whether the run on screen is finished (11h: its text then outlasts a
	// language switch)
	const [finished, setFinished] = useState(false);
	// by name: the display settings must not reach the run, where any
	// change of its settings starts it again; they go to the drawing
	const {
		errorMode,
		typography,
		lineBreaks,
		paragraphsPerRun,
		caretStyle,
		smoothCaret,
		showLiveWpm,
		showLiveAccuracy,
		visibleLines,
		fontSize,
		font,
	} = useAppSettings().appSetting.typing;
	const request = useChosenText(readTextRequest(params));
	const asked = useTypingContent(request, { paragraphs: paragraphsPerRun });
	// a finished run keeps its text through a language switch (owner, 11h:
	// 2a): the same text asked for (the request and the count), whatever
	// its language
	const content = useStableText(
		asked,
		JSON.stringify([request, paragraphsPerRun]),
		finished
	);

	/**
	 * What Next does for what comes next: a link to its address (the run's
	 * articles from where it stopped, none listed for random ones, or
	 * Practice with no number, where the page picks one not seen yet), so
	 * Back returns.
	 *
	 * @param next - What comes next.
	 * @returns Next's action.
	 */
	const nextAction = (next: NextText): NextAction => {
		const search =
			next.type === 'article'
				? articleQuery(next.ids, next.from)
				: practiceQuery();
		return { to: { pathname: localePath(PAGE_ROUTES.HOME, language), search } };
	};

	// the kind asked for: the row shows it, and "not found" uses its words
	const kind: ShownKind =
		request.type === 'notFound' ? request.kind : request.type;

	/**
	 * A kind's address: one of its texts, picked (Practice: one not seen
	 * yet) or random (News), in the page's language.
	 *
	 * @param shown - The kind.
	 * @returns Its address, e.g. `{ pathname: '/', search: '?kind=article' }`.
	 */
	const kindAddress = (shown: ShownKind) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search: shown === 'practice' ? practiceQuery() : articleQuery([]),
	});

	/** Try Again's click: ask again, then focus the page's start (the button goes). */
	const retry = () => {
		if (content.status === 'failed') content.retry();
		focusPageStart();
	};

	return (
		// the screen less the header (its clearance, 7.25rem: a few px more
		// than the header itself, so the text sits a little above the middle)
		<section className="py-6 md:flex md:min-h-[calc(100svh-var(--header-clearance))] md:flex-col md:justify-center">
			{/* no description: PageMeta uses the home description by default */}
			<PageMeta title={t('SEO.HOME.TITLE')} />
			<h1 className="sr-only">{t('SEO.HOME.TITLE')}</h1>
			<div className="mx-auto w-full max-w-3xl">
				{/* the row above the text: the kind, New Text, the settings
				    (11g-3a; the search joins it in 11g-3b). The page's, not the
				    run's, so it stays while an article loads and a dialog open
				    then stays open (plan 11d) */}
				<TextChoices kind={kind} addressOf={kindAddress} />
				{content.status === 'ready' ? (
					<TypingPractice
						segments={content.segments}
						options={{ errorMode, typography, lineBreaks }}
						display={{
							caretStyle,
							smoothCaret,
							showLiveWpm,
							showLiveAccuracy,
							visibleLines,
							fontSize,
							font,
						}}
						credits={content.texts}
						next={nextAction(content.next)}
						onFinishedChange={setFinished}
					/>
				) : (
					<TextStatus display={{ visibleLines, fontSize }}>
						{content.status === 'loading' && t('TYPING.ARTICLE_LOADING')}
						{content.status === 'notFound' && (
							<p>
								{kind === 'practice'
									? t('TYPING.TEXT_NOT_FOUND')
									: t('TYPING.ARTICLE_NOT_FOUND')}{' '}
								<Link
									to={localePath(PAGE_ROUTES.HOME, language)}
									className={TEXT_LINK}
								>
									{t('TYPING.TYPE_SOMETHING_ELSE')}
								</Link>
							</p>
						)}
						{content.status === 'failed' && (
							<SectionErrorMessage
								message={
									<>
										{t('TYPING.ARTICLE_LOAD_ERROR')}{' '}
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
		</section>
	);
}
