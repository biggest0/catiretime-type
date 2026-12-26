import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { AttributionLine } from '@/components/typing/content/AttributionLine';
import { PARENT_SITE } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';

const TITLE = 'Cat Wins Election';
const ATTRIBUTION = {
	publisher: PARENT_SITE.name,
	sourceUrl: `${PARENT_SITE.url}/article/0ca44d28-1e3a-494d-bfbb-23948b6d4e96`,
};

/**
 * The link's name for screen readers, from a language's file.
 *
 * @param text - That language's `TYPING.CREDIT_LINK`.
 * @returns It with the title and the publisher filled in.
 */
const linkName = (text: string) =>
	text.replace('{{title}}', TITLE).replace('{{publisher}}', PARENT_SITE.name);

afterEach(async () => {
	await i18n.changeLanguage('en');
	localStorage.clear();
});

describe('AttributionLine', () => {
	it('says "From Çatire Time", the name a link to the article (owner, 11d)', () => {
		const { container } = renderWithProviders(
			<AttributionLine title={TITLE} attribution={ATTRIBUTION} />
		);

		expect(container).toHaveTextContent(
			`${en.TYPING.CREDIT_FROM} ${PARENT_SITE.name}`
		);
		const link = screen.getByRole('link', {
			name: linkName(en.TYPING.CREDIT_LINK),
		});
		expect(link).toHaveAttribute('href', ATTRIBUTION.sourceUrl);
		expect(link).toHaveTextContent(PARENT_SITE.name);
	});

	it('opens the article in a new tab, saying so, and gives it nothing of this page', () => {
		renderWithProviders(
			<AttributionLine title={TITLE} attribution={ATTRIBUTION} />
		);

		const link = screen.getByRole('link');
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
		// the name says where it goes, and keeps the words seen (WCAG 2.5.3)
		const name = link.getAttribute('aria-label') ?? '';
		expect(name).toContain(TITLE);
		expect(name).toContain(PARENT_SITE.name);
	});

	it('is written in French on a French page', async () => {
		await i18n.changeLanguage('fr');
		const { container } = renderWithProviders(
			<AttributionLine title={TITLE} attribution={ATTRIBUTION} />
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
