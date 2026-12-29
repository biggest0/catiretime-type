import { useTranslation } from 'react-i18next';

import { MobileNavLink } from '@/components/layout/navBar/MobileNavLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useLanguage } from '@/hooks/useLanguage';
import { useNavSections } from '@/hooks/useNavSections';
import { localePath } from '@/i18n/languageAddress';

/**
 * The menu's section links, one per section the visitor sees
 * (`useNavSections()`): the only place they're shown since 0.7.1, when the
 * header's section bar gave way to the menu (owner).
 *
 * @returns The links, stacked.
 */
export function NavigationLinks() {
	const { t } = useTranslation();
	// each section in the visitor's language (plan 4.6, CK)
	const language = useLanguage();
	const sections = useNavSections();

	return (
		<div className="space-y-4">
			{sections.map(({ path, labelKey }) => (
				<MobileNavLink
					key={path}
					linkTo={localePath(path, language)}
					linkLabel={t(labelKey)}
					// current only at its own address: `/` is under nothing, but
					// `/fr/browse/` is under `/fr/`
					end={path === PAGE_ROUTES.HOME}
				/>
			))}
		</div>
	);
}
