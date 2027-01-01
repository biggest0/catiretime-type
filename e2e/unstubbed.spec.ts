import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import { stubAnonymousVisitor } from './support/stubApi';

// What the tests' fake backend does with a request no stub answers (plan
// 12.7b): it refuses it, as CI does, where nothing listens at the test
// build's API address (config.ts's fallback when the build has no
// VITE_API_URL). Before, it left the browser and a local server there
// answered: found in 12.5j-1, where Browse's News, unstubbed, drew that
// server's articles; 11 tests did so in a full run (33 requests, measured).

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

test("a request no stub answers reaches no server: Browse's News, unstubbed, says it couldn't load, as on CI (12.7b)", async ({
	page,
}) => {
	await page.goto('/browse/');

	await expect(page.getByText(en.COMMON.LOAD_ERROR)).toBeVisible();
	await expect(page.getByRole('main').getByRole('article')).toHaveCount(0);
});
