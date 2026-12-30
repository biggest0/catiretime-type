import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import {
	AttributionLine,
	type Credit,
} from '@/components/typing/content/AttributionLine';
import { PARENT_SITE } from '@/constants/site';
import type { WorkCredit } from '@/types/typingTypes';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

/**
 * A Çatire Time article's credit.
 *
 * @param title - Its title.
 * @param id - Its id, for its address there.
 * @returns The credit.
 */
const creditFor = (title: string, id: string): Credit => ({
	title,
	attribution: {
		type: 'publisher',
		publisher: PARENT_SITE.name,
		sourceUrl: `${PARENT_SITE.url}/article/${id}`,
	},
});

const FIRST = creditFor(
	'Cat Wins Election',
	'0ca44d28-1e3a-494d-bfbb-23948b6d4e96'
);
const SECOND = creditFor(
	'Dog Joins Senate',
	'7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6'
);

/**
 * A link's name for screen readers, from a language's file.
 *
 * @param text - That language's `TYPING.CREDIT_LINK`.
 * @param title - The article's title.
 * @returns It with the title and the publisher filled in.
 */
const linkName = (text: string, title = FIRST.title) =>
	text.replace('{{title}}', title).replace('{{publisher}}', PARENT_SITE.name);

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('AttributionLine', () => {
	it('says "From Çatire Time", the name a link to the article (owner, 11d)', () => {
		const { container } = renderWithProviders(
			<AttributionLine credits={[FIRST]} />
		);

		expect(container).toHaveTextContent(
			`${en.TYPING.CREDIT_FROM} ${PARENT_SITE.name}`
		);
		const link = screen.getByRole('link', {
			name: linkName(en.TYPING.CREDIT_LINK),
		});
		expect(link).toHaveAttribute('href', FIRST.attribution.sourceUrl);
		expect(link).toHaveTextContent(PARENT_SITE.name);
	});

	it('opens the article in a new tab, saying so, and gives it nothing of this page', () => {
		renderWithProviders(<AttributionLine credits={[FIRST]} />);

		const link = screen.getByRole('link');
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
		// the name says where it goes, and keeps the words seen (WCAG 2.5.3)
		const name = link.getAttribute('aria-label') ?? '';
		expect(name).toContain(FIRST.title);
		expect(name).toContain(PARENT_SITE.name);
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<AttributionLine credits={[FIRST]} />
		);

		expect(container).toHaveTextContent(
			`${fr.TYPING.CREDIT_FROM} ${PARENT_SITE.name}`
		);
		expect(screen.getByRole('link')).toHaveAttribute(
			'aria-label',
			linkName(fr.TYPING.CREDIT_LINK)
		);
	});
});

describe('AttributionLine, a run over several articles (owner, 11g: 5a)', () => {
	it('names each on one line, its title a link to it: "From Çatire Time: A · B"', () => {
		const { container } = renderWithProviders(
			<AttributionLine credits={[FIRST, SECOND]} />
		);

		const intro = en.TYPING.CREDIT_FROM_SEVERAL.replace(
			'{{publisher}}',
			PARENT_SITE.name
		);
		expect(container).toHaveTextContent(
			`${intro} ${FIRST.title} · ${SECOND.title}`
		);
		const links = screen.getAllByRole('link');
		expect(links).toHaveLength(2);
		for (const [link, credit] of links.map(
			(one, i) => [one, [FIRST, SECOND][i]] as const
		)) {
			expect(link).toHaveTextContent(credit.title);
			expect(link).toHaveAttribute('href', credit.attribution.sourceUrl);
			expect(link).toHaveAttribute('target', '_blank');
			expect(link).toHaveAttribute('rel', 'noopener noreferrer');
			expect(link).toHaveAccessibleName(
				linkName(en.TYPING.CREDIT_LINK, credit.title)
			);
		}
	});

	it('keeps to one line on every screen, each title cut short with "…" (owner, 0.7.1)', () => {
		renderWithProviders(<AttributionLine credits={[FIRST, SECOND]} />);

		// above the text: a second line would move the text as it arrives,
		// and again on each Next; jsdom draws nothing, so e2e/articles.spec.ts
		// measures it
		const line = screen.getAllByRole('link')[0].closest('p');
		expect(line).toHaveClass('flex', 'whitespace-nowrap');
		for (const link of screen.getAllByRole('link')) {
			expect(link).toHaveClass('min-w-0');
			expect(link.querySelector('.truncate')).not.toBeNull();
			// the whole title, for a pointer resting on a cut one
			expect(link).toHaveAttribute('title');
		}
	});

	it('hides the dots between the titles from screen readers', () => {
		const { container } = renderWithProviders(
			<AttributionLine credits={[FIRST, SECOND]} />
		);

		const dot = [...container.querySelectorAll('span')].find(
			(span) => span.textContent?.trim() === '·'
		);
		expect(dot).toHaveAttribute('aria-hidden', 'true');
	});

	it('is written in French on a French page, spaced before the colon', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<AttributionLine credits={[FIRST, SECOND]} />
		);

		expect(container.querySelector('p')!.textContent).toContain(
			fr.TYPING.CREDIT_FROM_SEVERAL.replace('{{publisher}}', PARENT_SITE.name)
		);
		expect(screen.getAllByRole('link')[1]).toHaveAccessibleName(
			linkName(fr.TYPING.CREDIT_LINK, SECOND.title)
		);
	});
});

describe('AttributionLine, its links (owner, 0.7.1)', () => {
	it('draws them without an underline, one on hover, the new-tab icon after each as their cue besides colour', () => {
		for (const credits of [[FIRST], [FIRST, SECOND]]) {
			const { unmount } = renderWithProviders(
				<AttributionLine credits={credits} />
			);

			// owner, 0.7.1: the underline drew the eye from the text being
			// typed. A link still needs a cue besides its colour (WCAG 1.4.1;
			// the amber is about 1.5:1 against the grey around it): the icon
			for (const link of screen.getAllByRole('link')) {
				const classes = [...link.classList];
				expect(classes).toContain('no-underline');
				expect(classes).toContain('hover:underline');
				expect(classes).not.toContain('underline');
				expect(link.querySelector('svg')).toHaveAttribute(
					'aria-hidden',
					'true'
				);
			}
			unmount();
		}
	});
});

describe('AttributionLine, its place (owner, 0.7.1)', () => {
	it('has no margin of its own: its place gives the room around it', () => {
		for (const credits of [[FIRST], [FIRST, SECOND]]) {
			const { unmount } = renderWithProviders(
				<AttributionLine credits={credits} />
			);

			// a margin, at any width (`mt-6`, `md:mb-18`…)
			const line = screen.getAllByRole('link')[0].closest('p')!;
			const margins = [...line.classList].filter((name) =>
				/^(\w+:)*-?m[trblxy]?-/.test(name)
			);
			expect(margins).toEqual([]);
			unmount();
		}
	});
});

// A quote's or a passage's credit (owner, 12.5a): a made-up author and work
// (plan §5.4).

/**
 * A work's credit, as the mappers give it, with a quote's title.
 *
 * @param fields - What's known besides the author.
 * @returns The credit.
 */
const workCredit = (
	fields: Omit<Partial<WorkCredit>, 'type'> = {}
): Credit => ({
	title: 'The cat on the third floor keeps its own…',
	attribution: { type: 'work', author: 'Mara Quill', ...fields },
});

/**
 * The credit line's text, exactly as written (no-break spaces kept).
 *
 * @param container - What was rendered.
 * @returns The line's text.
 */
const lineText = (container: HTMLElement) =>
	container.querySelector('p')?.textContent ?? '';

describe("AttributionLine, a work's credit (owner, 12.5a)", () => {
	it("names the author first, then the work and its year, never a quote's opening words (1a)", () => {
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({ workTitle: 'Notes from the Third Floor', year: 1911 }),
				]}
			/>
		);

		expect(lineText(container)).toBe(
			'Mara Quill, Notes from the Third Floor (1911)'
		);
	});

	it("draws the work's title as a title, in italics (3a)", () => {
		renderWithProviders(
			<AttributionLine
				credits={[workCredit({ workTitle: 'Notes from the Third Floor' })]}
			/>
		);

		const work = screen.getByText('Notes from the Third Floor');
		expect(work.tagName).toBe('CITE');
		expect(work).toHaveClass('italic');
	});

	it("puts a passage's own title in quotation marks, before its work (3a)", () => {
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({
						passageTitle: 'The Kettle',
						workTitle: 'Small Hours',
						year: 1908,
					}),
				]}
			/>
		);

		expect(lineText(container)).toBe(
			`Mara Quill, ${en.TYPING.CREDIT_PASSAGE_TITLE.replace('{{title}}', 'The Kettle')}, Small Hours (1908)`
		);
	});

	it("names a translator, then the year, the translation's (4a)", () => {
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({
						workTitle: 'Notes from the Third Floor',
						translator: 'Jules Arden',
						year: 1911,
					}),
				]}
			/>
		);

		expect(lineText(container)).toBe(
			`Mara Quill, Notes from the Third Floor, ${en.TYPING.CREDIT_TRANSLATOR.replace('{{translator}}', 'Jules Arden')} (1911)`
		);
	});

	it('credits an author alone, or with a year, with nothing more', () => {
		const { container, rerender } = renderWithProviders(
			<AttributionLine credits={[workCredit()]} />
		);
		expect(lineText(container)).toBe('Mara Quill');

		rerender(<AttributionLine credits={[workCredit({ year: 1911 })]} />);
		expect(lineText(container)).toBe('Mara Quill (1911)');
	});

	it('links nowhere: nothing leads out of the site (2c)', () => {
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({
						workTitle: 'Notes from the Third Floor',
						sourceUrl: 'https://example.com/notes',
					}),
				]}
			/>
		);

		expect(screen.queryByRole('link')).not.toBeInTheDocument();
		expect(container).not.toHaveTextContent('example.com');
	});

	it('is written in French on a French page, spaced as the OQLF does', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({
						passageTitle: 'La Bouilloire',
						workTitle: 'Petites Heures',
						translator: 'Jules Arden',
						year: 1908,
					}),
				]}
			/>
		);

		expect(lineText(container)).toBe(
			`Mara Quill, ${fr.TYPING.CREDIT_PASSAGE_TITLE.replace('{{title}}', 'La Bouilloire')}, Petites Heures, ${fr.TYPING.CREDIT_TRANSLATOR.replace('{{translator}}', 'Jules Arden')} (1908)`
		);
	});

	it("keeps to one line, the work's title cut first, then the others (the year never)", () => {
		const { container } = renderWithProviders(
			<AttributionLine
				credits={[
					workCredit({
						passageTitle: 'The Kettle',
						workTitle: 'Small Hours',
						translator: 'Jules Arden',
						year: 1908,
					}),
				]}
			/>
		);

		// jsdom draws nothing: the browser tests measure it once a quote shows
		// (12.5b)
		expect(container.querySelector('p')).toHaveClass(
			'flex',
			'whitespace-nowrap'
		);
		const work = screen.getByText('Small Hours');
		// never down to nothing: a letter and "…" at least (12.5b); the room
		// the others leave, up to its whole length, so it's cut first and
		// alone (12.5c: a shared shrinking cut the others by a sliver)
		expect(work).toHaveClass(
			'truncate',
			'min-w-[2em]',
			'basis-0',
			'grow',
			'max-w-max'
		);
		expect(work).not.toHaveClass('shrink-[100]');
		// the whole title, for a pointer resting on a cut one
		expect(work).toHaveAttribute('title', 'Small Hours');
		for (const text of ['Mara Quill', 'The Kettle']) {
			expect(screen.getByText(text, { exact: false })).toHaveClass(
				'truncate',
				'min-w-[2em]'
			);
		}
		expect(screen.getByText('(1908)', { exact: false })).toHaveClass(
			'shrink-0'
		);
	});
});
