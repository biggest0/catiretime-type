import { describe, expect, it } from 'vitest';

import robotsTxt from '@/../public/robots.txt?raw';

// Pages that must stay out of search results say so themselves (PageMeta's
// noindex). A crawler reads that only if robots.txt lets it fetch the page:
// "If the page is blocked by a robots.txt file… the crawler will never see
// the noindex rule, and the page can still appear in search results"
// (Google Search Central, "Block Search indexing with noindex"; plan 4.6, CJ)

/**
 * The paths robots.txt keeps crawlers from fetching.
 *
 * @param file - The robots.txt text.
 * @returns Each `Disallow` rule's path, in file order; an empty `Disallow:`
 * blocks nothing and isn't listed. Example: `['/login']`.
 */
function blockedPaths(file: string): string[] {
	return file
		.split('\n')
		.map((line) => /^\s*disallow\s*:\s*(\S+)/i.exec(line)?.[1])
		.filter((path) => path !== undefined);
}

describe('robots.txt', () => {
	it('lets every crawler fetch every page, so each can read its noindex', () => {
		expect(robotsTxt).toMatch(/^User-agent: \*$/m);
		expect(blockedPaths(robotsTxt)).toEqual([]);
	});
});
