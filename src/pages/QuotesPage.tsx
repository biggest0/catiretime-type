import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';

/**
 * The quotes section: a random quote, then a list (Phase 12). A placeholder until then:
 * what the section will hold, the same sentence search engines get, and
 * that it's coming.
 *
 * @returns The quotes page.
 */
export default function QuotesPage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.QUOTES.TITLE')}
				description={t('SEO.QUOTES.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.QUOTES.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.QUOTES.DESCRIPTION')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>
		</section>
	);
}
