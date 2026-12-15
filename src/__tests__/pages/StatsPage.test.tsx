import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/__tests__/helpers/renderWithProviders';
import { PAGE_ROUTES } from '@/constants/routes';
import { SITE_NAME } from '@/constants/site';
import i18n from '@/i18n/config';
import en from '@/i18n/en/common.json';
import fr from '@/i18n/fr/common.json';
import StatsPage from '@/pages/StatsPage';
import {
	ROBOTS_INDEX,
	ROBOTS_NOINDEX,
	robotsDirective,
} from '@/utils/seo/robots';
// the real index.html, so PageMeta edits the tags the app actually ships
import indexHtml from '@/../index.html?raw';

// The site as it will be after launch, open to search (plan 15.2): until
// then every page says noindex, so the page's own noindex couldn't be seen.
vi.mock('@/constants/site', async (importOriginal) => ({
	...(await importOriginal<typeof import('@/constants/site')>()),
	SEARCH_INDEXING: true,
}));

const shippedHead = new DOMParser().parseFromString(indexHtml, 'text/html').head
	.innerHTML;

beforeEach(() => {
	document.head.innerHTML = shippedHead;
});

afterEach(async () => {
	await i18n.changeLanguage('en');
	// after the language reset, which saves 'en' again
	localStorage.clear();
});

/** Renders the page at its address. The guard around it has its own tests. */
function renderPage() {
	renderWithProviders(<StatsPage />, { route: PAGE_ROUTES.STATS });
}

describe('StatsPage', () => {
	it('says what it will show, and that it is coming (plan 7.2e)', () => {
		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: en.SEO.STATS.TITLE })
		).toBeInTheDocument();
		expect(screen.getByText(en.PAGES.STATS.BODY)).toBeInTheDocument();
		expect(screen.getByText(en.COMMON.COMING_SOON)).toBeInTheDocument();
		expect(document.title).toBe(`${en.SEO.STATS.TITLE} | ${SITE_NAME}`);
	});

	it('stays out of search once the site is open to it', () => {
		// the mock took: an ordinary page would now be indexed
		expect(robotsDirective(false)).toBe(ROBOTS_INDEX);

		renderPage();

		expect(
			document.head
				.querySelector('meta[name="robots"]')
				?.getAttribute('content')
		).toBe(ROBOTS_NOINDEX);
	});

	it("is in the visitor's language", async () => {
		await i18n.changeLanguage('fr');

		renderPage();

		expect(
			screen.getByRole('heading', { level: 1, name: fr.SEO.STATS.TITLE })
		).toBeInTheDocument();
		expect(screen.getByText(fr.PAGES.STATS.BODY)).toBeInTheDocument();
	});
});
