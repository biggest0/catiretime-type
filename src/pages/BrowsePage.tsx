import { useTranslation } from 'react-i18next';

import { SectionHeader } from '@/components/common/layout/SectionHeader';
import { PageMeta } from '@/components/common/seo/PageMeta';
import { TEXT_KINDS, type TextKind } from '@/constants/routes';
import { PARENT_SITE } from '@/constants/site';

/**
 * Each kind's group in `PAGES.BROWSE`, which holds its section's heading and
 * sentence. A kind added to `TEXT_KINDS` without one here is a type error.
 */
const SECTION_TEXTS = {
	article: 'ARTICLE',
	passage: 'PASSAGE',
	quote: 'QUOTE',
	drill: 'DRILL',
} as const satisfies Record<TextKind, string>;

/**
 * The catalogue: every text the app has, one section per kind (plan D21).
 * Choosing a text will open it on the typing page. A placeholder until the
 * sections fill in (Phases 11–12): what the page and each section will
 * hold, and that it's coming.
 *
 * @returns The Browse page.
 */
export default function BrowsePage() {
	const { t } = useTranslation();

	return (
		<section className="py-6">
			<PageMeta
				title={t('SEO.BROWSE.TITLE')}
				description={t('SEO.BROWSE.DESCRIPTION')}
			/>
			<SectionHeader title={t('SEO.BROWSE.TITLE')} as="h1" />
			<p className="max-w-2xl text-foreground-secondary">
				{t('SEO.BROWSE.DESCRIPTION')}
			</p>
			<p className="mt-4 max-w-2xl text-foreground-secondary">
				{t('COMMON.COMING_SOON')}
			</p>

			{/* one section per kind, in TEXT_KINDS order */}
			{TEXT_KINDS.map((kind) => {
				const group = SECTION_TEXTS[kind];
				return (
					<section key={kind} className="mt-8 max-w-2xl space-y-2">
						<h2 className="text-lg text-foreground">
							{t(`PAGES.BROWSE.${group}.TITLE` as const, {
								parentSite: PARENT_SITE.name,
							})}
						</h2>
						<p className="text-foreground-secondary">
							{t(`PAGES.BROWSE.${group}.BODY` as const, {
								parentSite: PARENT_SITE.name,
							})}
						</p>
					</section>
				);
			})}
		</section>
	);
}
