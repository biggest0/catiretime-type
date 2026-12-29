import { expect, test } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubForgotPassword,
	TEST_USER,
} from './support/stubApi';

// Forced colours (Windows "contrast themes") replace the page's colours with
// the visitor's own few: every background becomes the page's, whatever the
// stylesheet says. Anything drawn with a background colour alone vanishes,
// and a state shown by colour alone (a waiting button's grey) is lost,
// unless it asks for one of those system colours. Chromium and Firefox apply
// the mode here; WebKit doesn't change its colours, so it passes untouched.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
	await page.emulateMedia({ forcedColors: 'active' });
});

// the brand row's button (a phone) and the bar's (from md, 0.7.1)
for (const width of [375, 1280]) {
	test(`the menu button's lines stay visible in forced colours (${width} px)`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 812 });
		await page.goto('/');
		const menuButton = page.getByRole('button', { name: en.NAVIGATION.MENU });
		await expect(menuButton).toBeVisible();
		const pageColour = await page.evaluate(
			() => getComputedStyle(document.body).backgroundColor
		);

		// the three lines are the whole icon (beside "Menu" from md)
		const lines = menuButton.locator('[aria-hidden="true"] > span');
		await expect(lines).toHaveCount(3);
		for (const line of await lines.all()) {
			await expect(line).not.toHaveCSS('background-color', pageColour);
		}
	});
}

test('a waiting button looks different from a working one in forced colours (BX)', async ({
	page,
}) => {
	await stubForgotPassword(page);
	await page.goto('/reset-password');
	const send = page.getByRole('button', { name: en.AUTH.SEND_RESET_LINK });
	await expect(send).toBeVisible();
	// a working button's text colour, as the mode draws it
	const textColour = (button: typeof send) =>
		button.evaluate((node) => getComputedStyle(node).color);
	const working = await textColour(send);

	await page.getByLabel(en.AUTH.EMAIL).fill(TEST_USER.email);
	await send.click();
	// the sent view's resend button, waiting 30 seconds
	const resend = page.getByRole('button', {
		name: en.AUTH.RESEND_IN_other.split('{{')[0],
	});
	await expect(resend).toHaveAttribute('aria-disabled', 'true');
	await expect
		.poll(() => resend.evaluate((node) => node.getAnimations().length))
		.toBe(0);

	// the mode replaces the grey fill and its text colour with the visitor's
	// button colours, so only a system colour (GrayText, as a disabled
	// button gets) can still say "not now"; without one it looked exactly
	// like a working button
	expect(await textColour(resend)).not.toBe(working);
});
