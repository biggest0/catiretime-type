import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { BrowseNav } from '@/components/browse/BrowseNav';
import en from '@/i18n/en/common.json';

const SECTIONS = [
	{ id: 'news', title: 'News' },
	{ id: 'quotes', title: 'Quotes' },
] as const;

describe('BrowseNav', () => {
	it("is a navigation landmark of its own, named apart from the menu's section links", () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} current="news" />);

		expect(
			screen.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
		).toBeInTheDocument();
	});

	it('switches to each section by its address, in order, News with none (owner, 12.5i: 1a)', () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} current="news" />, {
			route: '/browse/',
		});

		expect(
			screen
				.getAllByRole('link')
				.map((link) => [link.textContent, link.getAttribute('href')])
		).toEqual([
			['News', '/browse/'],
			['Quotes', '/browse/?section=quotes'],
		]);
	});

	it("starts a section at its first page, unfiltered: another section's category or page left behind", () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} current="news" />, {
			route: '/browse/?category=world&page=2',
		});

		expect(screen.getByRole('link', { name: 'Quotes' })).toHaveAttribute(
			'href',
			'/browse/?section=quotes'
		);
	});

	it('underlines the section shown, and only it, in every style (owner, after 12.5i-2)', () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} current="quotes" />, {
			route: '/browse/?section=quotes',
		});

		const shown = screen.getByRole('link', { name: 'Quotes' });
		const other = screen.getByRole('link', { name: 'News' });
		expect(shown).toHaveAttribute('aria-current', 'true');
		expect(shown).toHaveClass('underline');
		// not the style's mark: Modern's is bold, with no underline
		expect(shown).not.toHaveClass('current-item');
		expect(shown).not.toHaveClass('font-bold');
		expect(other).not.toHaveAttribute('aria-current');
		expect(other).not.toHaveClass('underline');
	});
});
