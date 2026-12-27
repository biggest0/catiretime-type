import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import {
	AttributionLine,
	type Credit,
} from '@/components/typing/content/AttributionLine';
import { PARENT_SITE } from '@/constants/site';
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

	it('keeps to one line from tablet width, each title cut short with "…" there', () => {
		renderWithProviders(<AttributionLine credits={[FIRST, SECOND]} />);

		// one line where the text is centred, so nothing moves as it arrives
		// (11d: 1a); jsdom draws nothing, so e2e/articles.spec.ts measures it
		const line = screen.getAllByRole('link')[0].closest('p');
		expect(line).toHaveClass('md:flex', 'md:whitespace-nowrap');
		for (const link of screen.getAllByRole('link')) {
			expect(link).toHaveClass('md:min-w-0');
			expect(link.querySelector('.md\\:truncate')).not.toBeNull();
			// the whole title, for a pointer resting on a cut one
			expect(link).toHaveAttribute('title');
		}
	});

	it('wraps on a phone, every title whole (owner, 11g-2: b)', () => {
		renderWithProviders(<AttributionLine credits={[FIRST, SECOND]} />);

		// nothing that keeps it on one line or cuts a title below md
		const line = screen.getAllByRole('link')[0].closest('p')!;
		const classes = [line, ...line.querySelectorAll('*')].flatMap((element) =>
			[...element.classList].filter((name) => !name.includes(':'))
		);
		for (const name of ['flex', 'whitespace-nowrap', 'truncate']) {
			expect(classes).not.toContain(name);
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
