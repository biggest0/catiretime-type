import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { Link, type To } from 'react-router-dom';

import { buttonVariants } from '@/components/ui/buttonVariants';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

export interface PagerProps {
	/** The page shown, from 1. */
	page: number;
	/** How many pages in all. */
	pages: number;
	/** The address of a page (its list's `#place` included, to focus it). */
	pageAddress: (page: number) => To;
}

/**
 * A list's pages (plan 11f; owner: 2a): "Previous · Page 2 of 6 · Next",
 * the two links drawn as outline buttons, Previous left out on the first
 * page and Next on the last, nothing at all when everything fits on one.
 * A navigation landmark named for the pages. The links carry
 * `IN_PAGE_NAVIGATION`: the page then focuses its list (through the
 * address's `#place`), instead of the page's own heading. Where the three
 * don't fit on one line (French at 320 px) they wrap.
 *
 * @param props - The page shown, how many, and each one's address.
 * @returns The pager, or nothing.
 */
export function Pager({ page, pages, pageAddress }: PagerProps) {
	const { t } = useTranslation();
	if (pages <= 1) return null;
	const link = buttonVariants({ variant: 'outline', size: 'sm' });

	return (
		<nav
			aria-label={t('COMMON.PAGES')}
			className="mt-6 flex flex-wrap items-center justify-between gap-3"
		>
			{page > 1 ? (
				<Link
					to={pageAddress(page - 1)}
					state={IN_PAGE_NAVIGATION}
					className={link}
				>
					<LuArrowLeft aria-hidden="true" data-icon="inline-start" />
					{t('COMMON.PREVIOUS')}
				</Link>
			) : (
				<span />
			)}
			<p className="text-sm text-muted-foreground">
				{t('COMMON.PAGE_OF', { page, pages })}
			</p>
			{page < pages ? (
				<Link
					to={pageAddress(page + 1)}
					state={IN_PAGE_NAVIGATION}
					className={link}
				>
					{t('COMMON.NEXT')}
					<LuArrowRight aria-hidden="true" data-icon="inline-end" />
				</Link>
			) : (
				<span />
			)}
		</nav>
	);
}
