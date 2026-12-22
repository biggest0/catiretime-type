import { useTranslation } from 'react-i18next';

import { PageMeta } from '@/components/common/seo/PageMeta';
import TypingPractice from '@/components/typing/TypingPractice';
import { SAMPLE_TEXT } from '@/constants/sampleText';
import { useLanguage } from '@/hooks/useLanguage';
import type { RunOptions } from '@/types/typingTypes';

/**
 * How the sample is typed: the §3.5 defaults, until 9.3e reads the saved
 * settings.
 */
const SAMPLE_OPTIONS: RunOptions = {
	errorMode: 'lenient',
	typography: 'relaxed',
	lineBreaks: 'enter',
};

/**
 * The home page, the typing page (plan D21, 9.3d): a run of the sample text
 * in the page's language (another language, another run). The text is the
 * page (owner, 9.3d): its title is for screen readers only, and the text
 * sits in a 48rem column (about 70 to 80 characters a line, WCAG 1.4.8),
 * centred in the screen from tablet width. On a phone it stays near the
 * top, where the keyboard leaves room.
 *
 * @returns The home page.
 */
export default function HomePage() {
	const { t } = useTranslation();
	const language = useLanguage();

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
					options={SAMPLE_OPTIONS}
				/>
			</div>
		</section>
	);
}
