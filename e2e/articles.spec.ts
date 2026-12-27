import { expect, test, type Page, type Route } from '@playwright/test';

import { TYPING_QUERY } from '../src/constants/routes';
import { PARENT_SITE } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubArticle,
	TEST_ARTICLE,
} from './support/stubApi';
import { homeAddress } from './support/home';

// An article on the typing page, from its address (plan 11d): loaded in the
// page's language and typed, credited under the text; and what takes the
// text's place while it loads, when it isn't found, or when loading fails.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/** The typing page's address for the test article. */
const ARTICLE_ADDRESS = `/?${TYPING_QUERY.KIND}=article&${TYPING_QUERY.ID}=${TEST_ARTICLE.id}`;

/**
 * The text drawn on the page, every character in order.
 *
 * @param page - The typing page.
 * @returns The text.
 */
function drawnText(page: Page): Promise<string> {
	return page
		.locator('main [data-index]')
		.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));
}

/**
 * The line in the text's place with a message.
 *
 * @param page - The typing page.
 * @param message - What it says.
 * @returns Its locator.
 */
function statusLine(page: Page, message: string) {
	return page.getByRole('status').filter({ hasText: message });
}

test('an article from the address is typed, credited to Çatire Time under it', async ({
	page,
}) => {
	const asked = await stubArticle(page);
	await page.goto(ARTICLE_ADDRESS);

	await expect(page.getByRole('textbox')).toBeAttached();
	expect(await drawnText(page)).toContain(TEST_ARTICLE.paragraphs.en[0]);
	expect(asked()[0].searchParams.get('lang')).toBe('en');

	// typed: the first key counts
	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[0][0]);
	await expect(page.locator('main [data-index="0"]')).toHaveClass(
		/text-typing-correct/
	);

	// the credit: "From Çatire Time", the name a link to the article there,
	// in a new tab (owner, 11d)
	const credit = page.getByRole('link', {
		name: en.TYPING.CREDIT_LINK.replace(
			'{{title}}',
			TEST_ARTICLE.title.en
		).replace('{{publisher}}', PARENT_SITE.name),
	});
	await expect(credit).toHaveAttribute(
		'href',
		`${PARENT_SITE.url}/article/${TEST_ARTICLE.id}`
	);
	await expect(credit).toHaveAttribute('target', '_blank');
	await expect(credit).toHaveText(PARENT_SITE.name);
	await expect(credit.locator('..')).toHaveText(
		`${en.TYPING.CREDIT_FROM} ${PARENT_SITE.name}`
	);
});

test('the French page asks for the article in French', async ({ page }) => {
	const asked = await stubArticle(page);
	await page.goto(`/fr${ARTICLE_ADDRESS}`);

	await expect(page.getByRole('textbox')).toBeAttached();
	expect(await drawnText(page)).toContain(TEST_ARTICLE.paragraphs.fr[0]);
	expect(asked()[0].searchParams.get('lang')).toBe('fr');
	await expect(page.locator('main')).toContainText(fr.TYPING.CREDIT_FROM);
});

test("an article the backend doesn't have: not found, and a link to Practice", async ({
	page,
}) => {
	await stubArticle(page, {
		status: 404,
		error: 'Article not found',
		code: 'ARTICLE_NOT_FOUND',
	});
	await page.goto(ARTICLE_ADDRESS);

	await expect(statusLine(page, en.TYPING.ARTICLE_NOT_FOUND)).toBeVisible();
	await page.getByRole('link', { name: en.TYPING.TYPE_SOMETHING_ELSE }).click();

	await expect(page).toHaveURL(homeAddress());
	await expect(page.getByRole('textbox')).toBeAttached();
	expect(await drawnText(page)).not.toContain(TEST_ARTICLE.paragraphs.en[0]);
});

test("an id that can't be an article's: not found, asking nothing", async ({
	page,
}) => {
	const asked = await stubArticle(page);
	await page.goto(`/?${TYPING_QUERY.KIND}=article&${TYPING_QUERY.ID}=..`);

	await expect(statusLine(page, en.TYPING.ARTICLE_NOT_FOUND)).toBeVisible();
	expect(asked()).toHaveLength(0);
});

test('a failed load: Try Again loads the article', async ({ page }) => {
	let calls = 0;
	// the article, for the second request; the route added after it runs
	// first (Playwright's order) and fails the first request only
	await stubArticle(page);
	await page.route(
		(url) => url.pathname.startsWith('/api/articles/'),
		async (route) => {
			calls += 1;
			if (calls === 1) {
				return route.fulfill({
					status: 500,
					json: { error: 'Internal server error', code: 'INTERNAL_ERROR' },
				});
			}
			return route.fallback();
		}
	);
	await page.goto(ARTICLE_ADDRESS);

	await expect(statusLine(page, en.TYPING.ARTICLE_LOAD_ERROR)).toBeVisible();
	await page.getByRole('button', { name: en.COMMON.RETRY }).click();

	await expect(page.getByRole('textbox')).toBeAttached();
	expect(await drawnText(page)).toContain(TEST_ARTICLE.paragraphs.en[0]);
});

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`nothing moves when the article arrives, at ${viewport.width} px (owner, 11d: 1a)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		let held: Route | undefined;
		await stubArticle(page);
		await page.route(
			(url) => url.pathname.startsWith('/api/articles/'),
			(route) => {
				held = route;
			}
		);
		await page.goto(ARTICLE_ADDRESS);
		const gear = page.getByRole('button', { name: en.TYPING.SETTINGS });
		const loading = statusLine(page, en.TYPING.ARTICLE_LOADING);
		await expect(loading).toBeVisible();
		const gearBefore = await gear.boundingBox();
		const textBefore = await loading.boundingBox();

		await held!.fallback();
		await expect(page.getByRole('textbox')).toBeAttached();

		// the text's window: the box that holds the characters (the progress
		// bar is overflow-hidden too)
		const window = page
			.locator('main [aria-hidden="true"].overflow-hidden')
			.filter({ has: page.locator('[data-index]') });
		const gearAfter = await gear.boundingBox();
		const textAfter = await window.boundingBox();
		expect(gearAfter!.y).toBeCloseTo(gearBefore!.y, 0);
		expect(textAfter!.y).toBeCloseTo(textBefore!.y, 0);
		expect(textAfter!.height).toBeCloseTo(textBefore!.height, 0);
	});
}

test('the settings opened while it loads stay open when it arrives (plan 11d)', async ({
	page,
}) => {
	let held: Route | undefined;
	await stubArticle(page);
	await page.route(
		(url) => url.pathname.startsWith('/api/articles/'),
		(route) => {
			held = route;
		}
	);
	await page.goto(ARTICLE_ADDRESS);
	await expect(statusLine(page, en.TYPING.ARTICLE_LOADING)).toBeVisible();
	await page.getByRole('button', { name: en.TYPING.SETTINGS }).click();
	await expect(page.getByRole('dialog')).toBeVisible();

	await held!.fallback();
	// the text, drawn behind the dialog (hidden from screen readers while
	// it's open, so found by its characters, not its field's role)
	await expect(page.locator('main [data-index]').first()).toBeAttached();

	await expect(page.getByRole('dialog')).toBeVisible();
});

test('Next goes on through the article, then to a Practice text; Back returns (plan 11e, 11g)', async ({
	page,
}) => {
	await stubArticle(page);
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	// one paragraph a run, by default
	expect(await drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);

	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[0]);
	await page.getByRole('link', { name: en.TYPING.NEXT }).click();

	await expect(page).toHaveURL(/[?&]from=2(&|$)/);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[1]);

	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[1]);
	await page.getByRole('link', { name: en.TYPING.NEXT }).click();

	// past the article's last paragraph: a Practice text, its number written
	// into the address. Wait for one to be drawn, not just for the article's
	// text to go: the address changes at once, and the page draws a moment
	// later (a navigation is a transition), so the results, which draw no
	// text, would pass that, and Back then would come before the new page
	// was drawn
	await expect(page).toHaveURL(homeAddress());
	await expect
		.poll(async () => {
			const text = await drawnText(page);
			return text !== '' && !text.includes(TEST_ARTICLE.paragraphs.en[1]);
		})
		.toBe(true);

	// Back: the article's second paragraph again
	await page.goBack();
	await expect(page).toHaveURL(/[?&]from=2(&|$)/);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[1]);
});
