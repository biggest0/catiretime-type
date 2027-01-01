import type { Page } from '@playwright/test';

import en from '../../src/i18n/en/common.json' with { type: 'json' };

/**
 * The home page's address once it has written its Practice text's number
 * in (plan 11g): a bare `/` becomes `/?kind=practice&id=7` as the page
 * loads, `/fr/` becomes `/fr/?kind=practice&id=7`, so a test that waits for
 * the home page waits for that (`toHaveURL` retries until it matches).
 *
 * @param language - The page's language: English at `/`, French at `/fr/`.
 * @returns A pattern for the whole address, e.g.
 *   `http://localhost:4174/?kind=practice&id=7`.
 */
export function homeAddress(language: 'en' | 'fr' = 'en'): RegExp {
	return language === 'en'
		? /^[a-z]+:\/\/[^/]+\/\?kind=practice&id=\d+$/
		: /^[a-z]+:\/\/[^/]+\/fr\/\?kind=practice&id=\d+$/;
}

/**
 * Clicks Next once the finished run's results are drawn (plan 11e). Next
 * shows at the finish, and the results panel, a file of its own, can
 * arrive a moment later and push it down (36 px for a run under a second,
 * measured in Firefox and Chromium, 2026-12-27): a click in that moment
 * lands where Next was, and nothing happens (1 run in 534, under the full
 * suite's load).
 *
 * @param page - The test's page, its run just finished.
 * @returns Once Next is clicked.
 */
export async function clickNext(page: Page): Promise<void> {
	await page.getByRole('region', { name: en.TYPING.RESULTS }).waitFor();
	await page.getByRole('link', { name: en.TYPING.NEXT }).click();
}

/**
 * Opens the typing settings' advanced part, in the open dialog (12.10):
 * every setting but the general three (Mistakes, the text size, the live
 * speed), and the keyboard shortcuts.
 *
 * @param page - The typing page, its settings open.
 * @param words - The page's language's strings, which name the button.
 */
export async function openAdvanced(
	page: Page,
	words: typeof en = en
): Promise<void> {
	await page
		.getByRole('dialog', { name: words.TYPING.SETTINGS })
		.getByRole('button', { name: words.TYPING.SETTINGS_ADVANCED })
		.click();
}
