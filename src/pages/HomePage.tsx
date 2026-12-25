import { useTranslation } from 'react-i18next';

import { PageMeta } from '@/components/common/seo/PageMeta';
import TypingPractice from '@/components/typing/TypingPractice';
import { SAMPLE_TEXT } from '@/constants/sampleText';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguage } from '@/hooks/useLanguage';

/**
 * The home page, the typing page (plan D21, 9.3d): a run of the sample text
 * in the page's language (another language, another run), typed with the
 * saved typing settings (9.3f; a change, here or in another tab, starts a
 * new run, unless the run is finished: 10c) and drawn with the display
 * ones (10d: a change never starts a new run). The text is the page
 * (owner, 9.3d): its title is for screen readers only, and the text
 * sits in a 48rem column (about 80 to 90 characters a line at the usual
 * 20 px, 55 to 78 at the bigger sizes: plan 10f; WCAG 1.4.8 suggests 80),
 * centred in the screen from tablet width. On a phone it stays near the
 * top, where the keyboard leaves room.
 *
 * @returns The home page.
 */
export default function HomePage() {
	const { t } = useTranslation();
	const language = useLanguage();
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

	return (
		// the screen less the header (its clearance, 7.25rem: a few px more
		// than the header itself, so the text sits a little above the middle)
		<section className="py-6 md:flex md:min-h-[calc(100svh-var(--header-clearance))] md:flex-col md:justify-center">
			{/* no description: PageMeta uses the home description by default */}
			<PageMeta title={t('SEO.HOME.TITLE')} />
			<h1 className="sr-only">{t('SEO.HOME.TITLE')}</h1>
			<div className="mx-auto w-full max-w-3xl">
				<TypingPractice
					segments={SAMPLE_TEXT[language]}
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
				/>
			</div>
		</section>
	);
}
