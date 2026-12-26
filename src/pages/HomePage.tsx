import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TextStatus } from '@/components/typing/content/TextStatus';
import TypingSettingsDialog from '@/components/typing/settings/TypingSettingsDialog';
import TypingPractice from '@/components/typing/TypingPractice';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguage } from '@/hooks/useLanguage';
import { useTypingContent } from '@/hooks/useTypingContent';
import { localePath } from '@/i18n/languageAddress';
import { focusPageStart } from '@/utils/a11y/pageFocus';
import { readTextRequest } from '@/utils/typing/typingQuery';

/**
 * The home page, the typing page (plan D21, 9.3d). Its address says what
 * to type (11d): an article (`/?kind=article&id=…`, loaded from the
 * backend in the page's language and credited under the text, "From
 * Çatire Time"), or the sample text (a bare address, or anything it can't
 * load yet: owner, 11d: 4a), in the page's language either way (another
 * language, another run). While an article loads, if it isn't found, or if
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
	const content = useTypingContent(readTextRequest(params));
	// by name: the display settings must not reach the run, where any
	// change of its settings starts it again; they go to the drawing
	const {
		errorMode,
		typography,
		lineBreaks,
		caretStyle,
		smoothCaret,
		showLiveWpm,
		showLiveAccuracy,
		visibleLines,
		fontSize,
		font,
	} = useAppSettings().appSetting.typing;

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
