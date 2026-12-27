import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { Pager } from '@/components/common/layout/Pager';
import en from '@/i18n/en/common.json';

/**
 * Renders a pager on Browse.
 *
 * @param page - The page shown.
 * @param pages - How many in all.
 */
function renderPager(page: number, pages: number) {
	return renderWithProviders(
		<Pager
			page={page}
			pages={pages}
			pageAddress={(to) => ({ search: `?page=${to}`, hash: '#news' })}
		/>,
		{ route: '/browse/' }
	);
}

/** "Page 2 of 6", as the file writes it. */
const pageOf = (page: number, pages: number) =>
	en.COMMON.PAGE_OF.replace('{{page, number}}', String(page)).replace(
		'{{pages, number}}',
		String(pages)
	);

describe('Pager', () => {
	it('is a navigation landmark named for the pages', () => {
		renderPager(2, 6);

		expect(
			screen.getByRole('navigation', { name: en.COMMON.PAGES })
		).toBeInTheDocument();
		expect(screen.getByText(pageOf(2, 6))).toBeInTheDocument();
	});

	it('links to the page before and after, back to the list (owner, 11f: 2a)', () => {
		renderPager(2, 6);

		expect(
			screen.getByRole('link', { name: en.COMMON.PREVIOUS })
		).toHaveAttribute('href', '/browse/?page=1#news');
		expect(screen.getByRole('link', { name: en.COMMON.NEXT })).toHaveAttribute(
			'href',
			'/browse/?page=3#news'
		);
	});

	it('has no Previous on the first page, nor Next on the last', () => {
		renderPager(1, 6);
		expect(
			screen.queryByRole('link', { name: en.COMMON.PREVIOUS })
		).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: en.COMMON.NEXT })).toBeVisible();
	});

	it('has no Next on the last page', () => {
		renderPager(6, 6);

		expect(
			screen.queryByRole('link', { name: en.COMMON.NEXT })
		).not.toBeInTheDocument();
	});

	it('shows nothing when everything fits on one page', () => {
		const { container } = renderPager(1, 1);

		expect(container).toBeEmptyDOMElement();
	});
});
