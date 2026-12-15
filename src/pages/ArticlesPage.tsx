import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';

/**
 * The articles section: Çatire Time's articles, a paragraph at a time
 * (Phase 11). A placeholder until then:
 * what the section will hold, the same sentence search engines get, and
 * that it's coming.
 *
 * @returns The articles page.
 */
export default function ArticlesPage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.ARTICLES.TITLE')}
				description={t('SEO.ARTICLES.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.ARTICLES.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.ARTICLES.DESCRIPTION')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>
		</section>
	);
}
