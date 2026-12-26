import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TextStatus } from '@/components/typing/content/TextStatus';
import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import TypingPractice from '@/components/typing/TypingPractice';
import type { NextAction } from '@/components/typing/toolbar/TypingToolbar';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguage } from '@/hooks/useLanguage';
import { useStableText } from '@/hooks/useStableText';
import { type NextText, useTypingContent } from '@/hooks/useTypingContent';
import { localePath } from '@/i18n/languageAddress';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import { articleQuery, readTextRequest } from '@/utils/typing/typingQuery';

/**
 * The home page, the typing page (plan D21, 9.3d). Its address says what
 * to type (11d): a run of an article's paragraphs (`/?kind=article&id=…`,
 * as many as the Paragraphs setting says from the address's `from`: 11e;
 * loaded from the backend in the page's language and credited under the
 * text, "From Çatire Time"), or a backup text (a bare address, or anything
 * it can't load yet: owner, 11d: 4a), in the page's language either way
 * (another language, another run). Next, under the results, goes on to the
 * article's next paragraphs, then to the backup texts, which take turns
 * (owner, 11e); which one is shown is kept here, not in the address (4a),
 * so a reload starts at the first. A language switch mid-run starts the
 * run again in the new language; after the finish, the results stay, and
 * Restart or Next gives the new language (owner, 11h: 1b, 2a;
 * `useStableText`). While an article loads, if it isn't found, or if
 * loading fails, a message takes the text's place (`TextStatus`; owner,
 * 11d: 1a, 2a, 3a), and the page stays: it's the home page, searchable,
 * `PageMeta` unchanged (the query isn't part of its search address).
 *
 * The run is typed with the saved typing settings (9.3f; a change, here or
 * in another tab, starts a new run, unless the run is finished: 10c) and
 * drawn with the display ones (10d: a change never starts a new run). The
 * text is the page (owner, 9.3d): its title is for screen readers only,
 * and the text sits in a 48rem column (about 80 to 90 characters a line
 * at the usual 20 px, 55 to 78 at the bigger sizes: plan 10f; WCAG 1.4.8
 * suggests 80), centred in the screen from tablet width. On a phone it
 * stays near the top, where the keyboard leaves room. Above the text, on
 * the right, the settings' gear (`TypingSettingsDialog`; owner, 10a).
 *
 * @returns The home page.
 */
export default function HomePage() {
	const { t } = useTranslation();
	const language = useLanguage();
	const [params] = useSearchParams();
	// which backup text: they take turns on Next (owner, 11e)
	const [backup, setBackup] = useState(0);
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
	const request = readTextRequest(params);
	const asked = useTypingContent(request, {
		paragraphs: paragraphsPerRun,
		backup,
	});
	// a finished run keeps its text through a language switch (owner, 11h:
	// 2a): the same text asked for (the request, the count, which backup
	// text), whatever its language
	const content = useStableText(
		asked,
		JSON.stringify([request, paragraphsPerRun, backup]),
		finished
	);

	/**
	 * What Next does for what comes next: a link to an address (the
	 * article's next paragraphs, or the backup texts at `/`), or the other
	 * backup text, which has no address.
	 *
	 * @param next - What comes next.
	 * @returns Next's action.
	 */
	const nextAction = (next: NextText): NextAction => {
		const home = localePath(PAGE_ROUTES.HOME, language);
		if (next.type === 'article') {
			return {
				to: { pathname: home, search: articleQuery(next.id, next.from) },
			};
		}
		if (next.type === 'backup') return { to: home };
		return { onSelect: () => setBackup((shown) => shown + 1) };
	};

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
				{/* the row above the text: the settings on the right (owner,
				    10a); the text's kind and search join it on the left (11g).
				    The page's, not the run's, so it stays while an article
				    loads and a dialog open then stays open (plan 11d) */}
				<div className="mb-2 flex justify-end">
					<TypingSettingsDialog />
				</div>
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
						credit={content.text ?? undefined}
						next={nextAction(content.next)}
						onFinishedChange={setFinished}
					/>
				) : (
					<TextStatus display={{ visibleLines, fontSize }}>
						{content.status === 'loading' && t('TYPING.ARTICLE_LOADING')}
						{content.status === 'notFound' && (
							<p>
								{t('TYPING.ARTICLE_NOT_FOUND')}{' '}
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
								message={t('TYPING.ARTICLE_LOAD_ERROR')}
								onRetry={retry}
							/>
						)}
					</TextStatus>
				)}
			</div>
		</section>
	);
}
