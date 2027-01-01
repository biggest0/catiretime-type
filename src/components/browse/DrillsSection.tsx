import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { ReadMore } from '@/components/browse/ReadMore';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { Pager } from '@/components/common/layout/Pager';
import { ContentCard } from '@/components/typing/content/ContentCard';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useDrillLessons } from '@/hooks/useDrillLessons';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
} from '@/utils/browse/browseQuery';
import { drillQuery } from '@/utils/typing/typingQuery';

/** The section's name in the address and its heading's `id`. */
const DRILLS_ID = 'drills';

interface DrillsSectionProps {
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Browse's Drills section (plan 12.5i-3; owner, 2026-12-31: "1b it should
 * be consistent throughout the app the standard we go with. 2a. 3a"),
 * headed by the kind's name and description: the drill lessons, the twenty
 * built into the app then the backend's, in their order, 10 a page as every
 * list (1b), from the typing page's own list (`useDrillLessons`: the
 * twenty's file loaded then, the backend's asked for, the titles in the
 * page's language). Each a card (2a): its number and title as the
 * dropdown names it ("7. E and I"; the backend's numbered on from 21), its
 * first paragraph as the body, Read More for the rest (`ReadMore`, the
 * lesson's own text: nothing asked), and Type This, to the lesson as
 * written (3a: `/?kind=drill&id=7`; the typing page's dropdown turns it
 * into a test of chunks or time). No line under the title: the title names
 * the new keys, and a review's are every key.
 *
 * Its states: loading while the twenty's file comes (and on a page the
 * backend's lessons will fill, while they come); the twenty failed, Try
 * Again; the backend's failed, the twenty still listed with a line saying
 * the others couldn't load, and Try Again; a page past the end, with a
 * link to the first. A page of the list goes to the section's heading
 * (`#drills`), which `BrowsePage` scrolls into view and focuses.
 *
 * @param props.page - The page of the list.
 * @returns The section.
 */
export function DrillsSection({ page }: DrillsSectionProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const { lessons, builtIn, backend, retry } = useDrillLessons(true);
	const heading = useRef<HTMLHeadingElement>(null);

	/** Try Again's click: ask again, focus on the section (the button goes). */
	const tryAgain = () => {
		retry();
		heading.current?.focus();
	};

	/**
	 * The section's address for a page, its heading the place.
	 *
	 * @param shown - The page.
	 * @returns The address.
	 */
	const addressOf = (shown: { page?: number }) => ({
		search: browseQuery({ section: 'drills', ...shown }),
		hash: `#${DRILLS_ID}`,
	});

	const first = (page - 1) * BROWSE_PAGE_SIZE;
	const shown = lessons.slice(first, first + BROWSE_PAGE_SIZE);
	const pages = pageCount(lessons.length, BROWSE_PAGE_SIZE);

	// what the status line says, in the list's place
	let status = null;
	if (shown.length === 0) {
		if (
			builtIn === 'loading' ||
			(lessons.length > 0 && backend === 'loading')
		) {
			status = t('PAGES.BROWSE.DRILLS_LOADING');
		} else if (lessons.length === 0) {
			status = (
				<SectionErrorMessage
					message={t('COMMON.LOAD_ERROR')}
					onRetry={tryAgain}
				/>
			);
		} else {
			status = (
				<>
					{t('PAGES.BROWSE.DRILLS_NO_SUCH_PAGE')}{' '}
					<Link
						to={addressOf({})}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{t('PAGES.BROWSE.FIRST_PAGE')}
					</Link>
				</>
			);
		}
	}

	return (
		<section aria-labelledby={DRILLS_ID} className="mt-10 max-w-3xl">
			<h2
				id={DRILLS_ID}
				ref={heading}
				// focused from code (a page of the list, Try Again)
				tabIndex={-1}
				className="text-2xl text-foreground"
			>
				{t('TYPING.KIND_DRILL')}
			</h2>
			<p className="mt-1 text-foreground-secondary">
				{t('TYPING.KIND_DRILL_HINT')}
			</p>
			{/* always there, so screen readers hear it change */}
			<div role="status" className="mt-6 text-foreground-secondary">
				{status}
			</div>
			{/* the twenty are listed; the backend's didn't come */}
			{lessons.length > 0 && backend === 'failed' && (
				<SectionErrorMessage
					className="mt-2 text-foreground-secondary"
					message={t('PAGES.BROWSE.DRILLS_BACKEND_ERROR')}
					onRetry={tryAgain}
				/>
			)}
			{shown.length > 0 && (
				<ul className="mt-2">
					{shown.map((lesson, index) => {
						// its number in the whole list, as the dropdown names it
						const name = t('TYPING.LESSON_NAME', {
							number: first + index + 1,
							title: lesson.title,
						});
						return (
							<li key={lesson.id}>
								<ContentCard
									title={name}
									body={
										<ReadMore
											shut={lesson.paragraphs[0] ?? ''}
											more={lesson.paragraphs.length > 1}
											paragraphs={lesson.paragraphs}
											name={name}
										/>
									}
									to={{
										pathname: localePath(PAGE_ROUTES.HOME, language),
										search: drillQuery(lesson.id),
									}}
									actionLabel={t('PAGES.BROWSE.TYPE_THIS')}
									actionName={t('PAGES.BROWSE.TYPE_THIS_NAMED', {
										title: name,
									})}
								/>
							</li>
						);
					})}
				</ul>
			)}
			{shown.length > 0 && (
				<Pager
					page={page}
					pages={pages}
					pageAddress={(to) => addressOf({ page: to })}
				/>
			)}
		</section>
	);
}
