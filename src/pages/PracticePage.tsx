import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';

/**
 * The practice section: typing drills (Phase 12). A placeholder until then:
 * what the section will hold, the same sentence search engines get, and
 * that it's coming.
 *
 * @returns The practice page.
 */
export default function PracticePage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.PRACTICE.TITLE')}
				description={t('SEO.PRACTICE.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.PRACTICE.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.PRACTICE.DESCRIPTION')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>
		</section>
	);
}
