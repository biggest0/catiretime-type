import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';

/**
 * The visitor's own results: their speed and accuracy over time (plan
 * 7.2e). Signed-in visitors only: `App.tsx` wraps it in `RequireAuth`.
 * Kept out of search with `noindex`, never a `robots.txt` line (plan 4.6,
 * CJ). A placeholder until typing results are saved (Phase 13): what it will
 * show, and that it's coming.
 *
 * @returns The Stats page.
 */
export default function StatsPage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta title={t('SEO.STATS.TITLE')} noindex />
			<SectionHeader title={t('SEO.STATS.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('PAGES.STATS.BODY')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>
		</section>
	);
}
