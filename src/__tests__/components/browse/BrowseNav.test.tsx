import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { BrowseNav } from '@/components/browse/BrowseNav';
import en from '@/i18n/en/common.json';

const SECTIONS = [
	{ id: 'news', title: 'News' },
	{ id: 'quotes', title: 'Quotes' },
];

describe('BrowseNav', () => {
	it("is a navigation landmark of its own, named apart from the menu's section links", () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} />);

		expect(
			screen.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
		).toBeInTheDocument();
	});

	it("links to each section's place on the page, in order (owner, 11f)", () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} />, {
			route: '/browse/',
		});

		expect(
			screen
				.getAllByRole('link')
				.map((link) => [link.textContent, link.getAttribute('href')])
		).toEqual([
			['News', '/browse/#news'],
			['Quotes', '/browse/#quotes'],
		]);
	});

	it("keeps the list's category and page in its links", () => {
		renderWithProviders(<BrowseNav sections={SECTIONS} />, {
			route: '/browse/?category=world&page=2',
		});

		expect(screen.getByRole('link', { name: 'News' })).toHaveAttribute(
			'href',
			'/browse/?category=world&page=2#news'
		);
	});
});
