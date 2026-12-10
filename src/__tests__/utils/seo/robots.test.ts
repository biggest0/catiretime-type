import { describe, expect, it } from 'vitest';

import { SEARCH_INDEXING } from '@/constants/site';
import {
	ROBOTS_INDEX,
	ROBOTS_NOINDEX,
	robotsDirective,
} from '@/utils/seo/robots';

// Every page's robots tag comes from this rule, in the built HTML
// (languagePages) and once the app runs (PageMeta): plan 5.3c.

describe('robotsDirective', () => {
	it('lets a page be indexed once the site is open to search', () => {
		expect(robotsDirective(false, true)).toBe(ROBOTS_INDEX);
	});

	it('keeps every page out of search while the site is closed (until launch)', () => {
		expect(robotsDirective(false, false)).toBe(ROBOTS_NOINDEX);
	});

	it('keeps a noindex page out of search either way', () => {
		expect(robotsDirective(true, true)).toBe(ROBOTS_NOINDEX);
		expect(robotsDirective(true, false)).toBe(ROBOTS_NOINDEX);
	});

	it('follows SEARCH_INDEXING unless told otherwise', () => {
		expect(robotsDirective(false)).toBe(
			robotsDirective(false, SEARCH_INDEXING)
		);
	});

	it('still follows links on a page kept out of search', () => {
		expect(ROBOTS_NOINDEX).toBe('noindex, follow');
	});
});
