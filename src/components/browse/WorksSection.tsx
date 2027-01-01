import { skipToken } from '@reduxjs/toolkit/query/react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft } from 'react-icons/lu';
import { Link } from 'react-router-dom';

import { PassageText } from '@/components/browse/PassageText';
import { SectionErrorMessage } from '@/components/common/feedback/SectionErrorMessage';
import { Pager } from '@/components/common/layout/Pager';
import { ContentCard } from '@/components/typing/content/ContentCard';
import { TEXT_LINK } from '@/components/ui/textLink';
import { PAGE_ROUTES } from '@/constants/routes';
import { useLanguage } from '@/hooks/useLanguage';
import { localePath } from '@/i18n/languageAddress';
import {
	useGetPassagesPageQuery,
	useGetWorksPageQuery,
} from '@/store/api/passageEndpoints';
import type { PassageInfo, Work, WorkForm } from '@/types/passageTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';
import {
	BROWSE_PAGE_SIZE,
	browseQuery,
	pageCount,
} from '@/utils/browse/browseQuery';
import { WORK_PAGE_SIZE } from '@/utils/typing/passageOrder';
import { passageQuery } from '@/utils/typing/typingQuery';

/** Each form's section: its name in the address, its words. */
const FORMS = {
	prose: {
		section: 'prose',
		title: 'TYPING.KIND_PROSE',
		hint: 'TYPING.KIND_PROSE_HINT',
		count: 'PAGES.BROWSE.PASSAGE_COUNT',
		back: 'PAGES.BROWSE.BACK_TO_PROSE',
	},
	poem: {
		section: 'poems',
		title: 'TYPING.KIND_POEM',
		hint: 'TYPING.KIND_POEM_HINT',
		count: 'PAGES.BROWSE.POEM_COUNT',
		back: 'PAGES.BROWSE.BACK_TO_POEMS',
	},
} as const;

/** A length's word, as the settings name it (12.5d). */
const LENGTH_WORDS = {
	short: 'TYPING.LENGTH_SHORT',
	medium: 'TYPING.LENGTH_MEDIUM',
	long: 'TYPING.LENGTH_LONG',
} as const;

interface WorksSectionProps {
	/** Prose or Poems. */
	form: WorkForm;
	/** The work whose passages are shown, by its id, or `null`: the works. */
	work: string | null;
	/** The page of the list, from 1. */
	page: number;
}

/**
 * Browse's Prose or Poems section (plan 12.5i-2; owner: 1a, 2a, 3a): two
 * sections, as the typing page's two kinds (12.5c: 1b), headed by the
 * kind's name and description. **The works** of the form, in the page's
 * language, 10 a page, in the backend's order (by author, then title):
 * each card its title, its author (the translator after them) and year,
 * then **its first passage** (12.5i-2b; owner: "it doesn't show any actual
 * readable text"; handoff §23: the backend sends it with the work): its
 * passages counted right after its title, on its line ("3 passages", what
 * says there's more: owner, after 12.5i-2b, "put it right after the
 * title"), its excerpt as the body (2a, no
 * title of its own), Type This for it, and, for a work of more than one,
 * See More to its passages beside it (3a); a
 * work the backend sends without one (none, or a backend before §23) keeps
 * the card it had: how many passages it has ("3 passages", a book of
 * poems' "2 poems") and See the Passages (12.5i-2: 2a). **A work's
 * passages** (1a: the work in the
 * address, `&work=…`, reached from its card's title since 12.5i-2c), in
 * order, 50 a page (the backend's most): **the work's title as the
 * section's heading, its author in the description's place** (once a
 * passage names them; owner, after 12.5i-2c: "lets make the header the
 * title"; the section's own name and description until then), "← Back to
 * Prose" or "← Back to Poems" under them ("All works" until then, read as
 * all works by the author), then each passage a card, its own title or
 * "Passage 2" (3a), its length's word, its excerpt with Read More, and
 * Type This to the typing page. The cards are every Browse
 * card's (`ContentCard`, `CARD_CLASSES`). A work's passages stay in the
 * language they were opened in through a language switch (a work is in
 * one; the typing page keeps a passage's too).
 *
 * Its states are News's: loading, failed (Try Again, focus on the
 * section's heading), none at all, and a page past the end with a link to
 * the first. A work's title, See the Passages, Back and a page of either
 * list go to the section's heading (`#prose`, `#poems`): `BrowsePage`
 * scrolls it into view and focuses it.
 *
 * @param props.form - Prose or Poems.
 * @param props.work - The work shown, if any.
 * @param props.page - The page of the list.
 * @returns The section.
 */
export function WorksSection({ form, work, page }: WorksSectionProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const words = FORMS[form];
	// The language a work's passages were opened in. A work is in one
	// language, and a language switch keeps the address, so its passages
	// stay in it, as the typing page keeps a passage's (12.5b: 1a; the new
	// language's list of that work would be empty); Back then lists
	// the new language's. Set while rendering, for each work shown.
	const [opened, setOpened] = useState({ work, language });
	if (opened.work !== work) setOpened({ work, language });
	const passagesLanguage = opened.work === work ? opened.language : language;
	// one list asked for: the works, or a work's passages
	const works = useGetWorksPageQuery(
		work === null
			? { page, limit: BROWSE_PAGE_SIZE, lang: language, form }
			: skipToken
	);
	const passages = useGetPassagesPageQuery(
		work === null
			? skipToken
			: { page, limit: WORK_PAGE_SIZE, lang: passagesLanguage, workId: work }
	);
	const heading = useRef<HTMLHeadingElement>(null);
	// the list shown: the works, or a work's passages
	const read = work === null ? works : passages;

	/** Try Again's click: ask again, focus on the section (the button goes). */
	const retry = () => {
		void read.refetch();
		heading.current?.focus();
	};

	/**
	 * A passage's address on the typing page, in the page's language.
	 *
	 * @param id - The passage's id.
	 * @returns The address, e.g. `/?kind=prose&id=…`.
	 */
	const typingAddress = (id: string) => ({
		pathname: localePath(PAGE_ROUTES.HOME, language),
		search: passageQuery(form, id),
	});

	/**
	 * The section's address for a work (or none: the works) and a page, its
	 * heading the place.
	 *
	 * @param shown - The work, and the page.
	 * @returns The address.
	 */
	const addressOf = (shown: { work?: string | null; page?: number }) => ({
		search: browseQuery({ section: words.section, ...shown }),
		hash: `#${words.section}`,
	});

	const workList: readonly Work[] = works.currentData?.works ?? [];
	const passageList: readonly PassageInfo[] =
		passages.currentData?.passages ?? [];
	const shown = work === null ? workList.length : passageList.length;
	const count =
		(work === null ? works.currentData?.count : passages.currentData?.count) ??
		0;
	const pages = pageCount(
		count,
		work === null ? BROWSE_PAGE_SIZE : WORK_PAGE_SIZE
	);

	// what the status line says, in the list's place
	let status = null;
	if (!read.currentData && read.isFetching) {
		status = t(
			work === null
				? 'PAGES.BROWSE.WORKS_LOADING'
				: 'PAGES.BROWSE.PASSAGES_LOADING'
		);
	} else if (!read.currentData && read.isError) {
		status = (
			<SectionErrorMessage message={t('COMMON.LOAD_ERROR')} onRetry={retry} />
		);
	} else if (read.currentData && shown === 0) {
		status =
			count === 0 ? (
				t(
					work === null
						? 'PAGES.BROWSE.WORKS_EMPTY'
						: 'PAGES.BROWSE.PASSAGES_EMPTY'
				)
			) : (
				<>
					{t(
						work === null
							? 'PAGES.BROWSE.WORKS_NO_SUCH_PAGE'
							: 'PAGES.BROWSE.PASSAGES_NO_SUCH_PAGE'
					)}{' '}
					<Link
						to={addressOf({ work })}
						state={IN_PAGE_NAVIGATION}
						className={TEXT_LINK}
					>
						{t('PAGES.BROWSE.FIRST_PAGE')}
					</Link>
				</>
			);
	}

	/**
	 * A work's small line: its author (the translator after them) and year.
	 *
	 * @param shownWork - The work.
	 * @returns E.g. "Mara Quill · 1911".
	 */
	const credit = (shownWork: Work) => (
		<>
			{shownWork.author}
			{shownWork.translator &&
				`, ${t('TYPING.CREDIT_TRANSLATOR', { translator: shownWork.translator })}`}
			{shownWork.year !== undefined && (
				<>
					<span aria-hidden="true"> · </span>
					{shownWork.year}
				</>
			)}
		</>
	);

	/**
	 * A passage's name: its own title, or its place in the work (3a).
	 *
	 * @param passage - The passage.
	 * @returns E.g. "The Kettle", "Passage 2".
	 */
	const passageName = (passage: PassageInfo) =>
		passage.title ??
		t('PAGES.BROWSE.PASSAGE_NUMBER', { number: passage.position });

	// the work shown, as its passages name it (none for a work with none,
	// or while they're on their way): its title the heading, its author the
	// description's place (owner, after 12.5i-2c: "lets make the header the
	// title"; the navigator and Back say which section it is)
	const named = work !== null ? passageList[0] : undefined;

	return (
		<section aria-labelledby={words.section} className="mt-10 max-w-3xl">
			<h2
				id={words.section}
				ref={heading}
				// focused from code (a work, a page of the list, Try Again)
				tabIndex={-1}
				className="text-2xl text-foreground"
			>
				{named ? named.workTitle : t(words.title)}
			</h2>
			<p className="mt-1 text-foreground-secondary">
				{named ? named.author : t(words.hint)}
			</p>
			{/* the way back to the works, an arrow before it (owner: "All works"
			    read as all works by the author) */}
			{work !== null && (
				<Link
					to={addressOf({})}
					state={IN_PAGE_NAVIGATION}
					className="mt-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"
				>
					<LuArrowLeft aria-hidden="true" />
					{t(words.back)}
				</Link>
			)}
			{/* always there, so screen readers hear it change */}
			<div role="status" className="mt-6 text-foreground-secondary">
				{status}
			</div>
			{work === null && workList.length > 0 && (
				<ul className="mt-2">
					{workList.map((shownWork) => {
						const first = shownWork.firstPassage;
						const named = { title: shownWork.title };
						return (
							<li key={shownWork.id}>
								{first ? (
									// its first passage, to read (Read More where it was cut)
									// and type; its title the way to its others (12.5i-2c)
									<ContentCard
										title={shownWork.title}
										titleLink={{
											to: addressOf({ work: shownWork.id }),
											state: IN_PAGE_NAVIGATION,
										}}
										// how many it has, right after its title: what says
										// there's more
										titleAside={t(words.count, {
											count: shownWork.passageCount,
										})}
										details={credit(shownWork)}
										body={
											<PassageText passage={first} name={shownWork.title} />
										}
										to={typingAddress(first.id)}
										actionLabel={t('PAGES.BROWSE.TYPE_THIS')}
										actionName={t('PAGES.BROWSE.TYPE_THIS_NAMED', named)}
									/>
								) : (
									// no first passage sent: its count, and its passages
									<ContentCard
										title={shownWork.title}
										details={credit(shownWork)}
										summary={t(words.count, {
											count: shownWork.passageCount,
										})}
										to={addressOf({ work: shownWork.id })}
										actionState={IN_PAGE_NAVIGATION}
										actionLabel={t('PAGES.BROWSE.SEE_PASSAGES')}
										actionName={t('PAGES.BROWSE.SEE_PASSAGES_NAMED', named)}
									/>
								)}
							</li>
						);
					})}
				</ul>
			)}
			{work !== null && passageList.length > 0 && (
				<ul className="mt-2">
					{passageList.map((passage) => (
						<li key={passage.id}>
							<ContentCard
								title={passageName(passage)}
								details={t(LENGTH_WORDS[passage.lengthBand])}
								body={
									<PassageText passage={passage} name={passageName(passage)} />
								}
								to={typingAddress(passage.id)}
								actionLabel={t('PAGES.BROWSE.TYPE_THIS')}
								actionName={t('PAGES.BROWSE.TYPE_THIS_NAMED', {
									title: passageName(passage),
								})}
							/>
						</li>
					))}
				</ul>
			)}
			{shown > 0 && (
				<Pager
					page={page}
					pages={pages}
					pageAddress={(to) => addressOf({ work, page: to })}
				/>
			)}
		</section>
	);
}
