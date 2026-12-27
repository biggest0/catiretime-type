import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
	ARTICLE_CATEGORIES,
	type ArticleCategory,
	CATEGORY_KEYS,
} from '@/constants/articleCategories';
import { cn } from '@/lib/utils';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import { browseQuery } from '@/utils/browse/browseQuery';

interface CategoryLinksProps {
	/** The category shown, or `null` for all of them. */
	current: ArticleCategory | null;
}

/**
 * The News section's subsections (owner, 11f: Ba, Ca): "All", then Çatire
 * Time's 8 categories, as links to each one's first page in Browse's
 * address (so Back and a shared link keep it: 1a). A list named for what
 * it holds. The one shown is marked for screen readers (`aria-current`)
 * and for the eye by more than colour (`current-item`: underlined in
 * Classic, bold in Modern), as the section bar's current link is. Each
 * link carries `IN_PAGE_NAVIGATION`, so focus stays on it and the page
 * doesn't scroll: only the list below changes.
 *
 * @param props.current - The category shown.
 * @returns The category links.
 */
export function CategoryLinks({ current }: CategoryLinksProps) {
	const { t } = useTranslation();
	const choices: (ArticleCategory | null)[] = [null, ...ARTICLE_CATEGORIES];

	return (
		<ul
			aria-label={t('PAGES.BROWSE.CATEGORIES')}
			className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm"
		>
			{choices.map((category) => {
				const isCurrent = category === current;
				return (
					<li key={category ?? 'all'}>
						<Link
							to={{ search: browseQuery({ category, page: 1 }) }}
							state={IN_PAGE_NAVIGATION}
							aria-current={isCurrent ? 'true' : undefined}
							className={cn(
								'text-foreground-secondary hover:text-foreground',
								isCurrent && 'current-item text-brand hover:text-brand'
							)}
						>
							{category ? t(CATEGORY_KEYS[category]) : t('CATEGORY.ALL')}
						</Link>
					</li>
				);
			})}
		</ul>
	);
}
