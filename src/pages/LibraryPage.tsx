import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';

/**
 * The library section: passages from novels and poems (Phase 12). A placeholder until then:
 * what the section will hold, the same sentence search engines get, and
 * that it's coming.
 *
 * @returns The library page.
 */
export default function LibraryPage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.LIBRARY.TITLE')}
				description={t('SEO.LIBRARY.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.LIBRARY.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.LIBRARY.DESCRIPTION')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>
		</section>
	);
}
