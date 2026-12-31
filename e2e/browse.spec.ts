import { expect, test, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubArticle,
	stubArticleList,
	stubQuote,
	stubQuoteList,
	TEST_ARTICLE,
	TEST_QUOTES,
} from './support/stubApi';

// Browse's News section (plan 11f): the navigator, the categories, a page
// of articles and the pages, each in the address; where focus and the
// scroll go after each; and Type This opening an article on the typing page.
// Its Quotes section (12.5i), the navigator switching to it.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * The titles of the articles shown, in order.
 *
 * @param page - Browse.
 * @returns The titles.
 */
function titlesShown(page: Page): Promise<string[]> {
	return page.locator('main article h3').allTextContents();
}

test('a page of articles, each typed from its Type This link', async ({
	page,
}) => {
	await stubArticleList(page);
	await stubArticle(page);
	await page.goto('/browse/');

	await expect.poll(() => titlesShown(page)).toHaveLength(10);
	await page
		.getByRole('link', {
			name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
				'{{title}}',
				TEST_ARTICLE.title.en
			),
		})
		.click();

	await expect(page).toHaveURL(new RegExp(`[?&]id=${TEST_ARTICLE.id}`));
	await expect(page.getByRole('textbox')).toBeAttached();
	await expect(page.locator('main')).toContainText(
		TEST_ARTICLE.paragraphs.en[0]
	);
});

test('a category keeps focus on its link and the page where it is (owner, 11f: Ba)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 667 });
	const asked = await stubArticleList(page);
	await page.goto('/browse/');
	await expect.poll(() => titlesShown(page)).toHaveLength(10);
	const business = page.getByRole('link', { name: en.CATEGORY.BUSINESS });
	await business.scrollIntoViewIfNeeded();
	const scrolled = await page.evaluate(() => window.scrollY);

	// from the keyboard: a click doesn't focus a link in Safari
	await business.focus();
	await page.keyboard.press('Enter');

	await expect(page).toHaveURL(/\/browse\/\?category=business$/);
	await expect.poll(() => titlesShown(page)).toContain('Story 14');
	await expect(business).toBeFocused();
	await expect(business).toHaveAttribute('aria-current', 'true');
	expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
	expect(asked().at(-1)?.searchParams.get('category')).toBe('business');
});

test('the next page puts focus on the News heading, in view below the header', async ({
	page,
}) => {
	await stubArticleList(page);
	await page.goto('/browse/');
	await expect.poll(() => titlesShown(page)).toHaveLength(10);

	await page.getByRole('link', { name: en.COMMON.NEXT }).click();

	await expect(page).toHaveURL(/\/browse\/\?page=2#news$/);
	await expect.poll(() => titlesShown(page)).toContain('Story 11');
	const heading = page.getByRole('heading', {
		level: 2,
		name: en.PAGES.BROWSE.ARTICLE.TITLE,
	});
	await expect(heading).toBeFocused();
	// in view, and not under the sticky header
	const top = await heading.evaluate(
		(element) => element.getBoundingClientRect().top
	);
	const headerBottom = await page
		.getByRole('banner')
		.evaluate((element) => element.getBoundingClientRect().bottom);
	expect(top).toBeGreaterThanOrEqual(headerBottom);

	// Back: the first page again
	await page.goBack();
	await expect.poll(() => titlesShown(page)).toContain('Story 2');
});

test('the navigator switches to Quotes and back, its link keeping focus, the category left behind (owner, 12.5i: 1a)', async ({
	page,
}) => {
	await stubArticleList(page);
	await stubQuoteList(page);
	await page.goto('/browse/?category=world');
	await expect.poll(() => titlesShown(page)).toHaveLength(10);
	const nav = page.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS });

	// from the keyboard: a clicked link takes no focus in Safari
	const quotes = nav.getByRole('link', { name: en.TYPING.KIND_QUOTE });
	await quotes.focus();
	await page.keyboard.press('Enter');

	await expect(page).toHaveURL(/\/browse\/\?section=quotes$/);
	await expect(
		page.getByRole('heading', { level: 2, name: en.TYPING.KIND_QUOTE })
	).toBeVisible();
	await expect(
		page.getByRole('heading', { level: 2, name: en.PAGES.BROWSE.ARTICLE.TITLE })
	).toHaveCount(0);
	await expect(quotes).toBeFocused();
	await expect(quotes).toHaveAttribute('aria-current', 'true');

	await nav.getByRole('link', { name: en.PAGES.BROWSE.ARTICLE.TITLE }).click();
	await expect(page).toHaveURL(/\/browse\/$/);
});

test("a quote typed from Browse's Quotes, its author's quotes a click away (owner, 12.5i: 2a, 3a)", async ({
	page,
}) => {
	await stubQuoteList(page);
	await stubQuote(page);
	const [mara] = TEST_QUOTES;
	await page.goto('/browse/?section=quotes');
	const shown = page.locator('main blockquote');
	await expect(shown).toHaveCount(2);

	// a quote's author: that author's quotes
	await page
		.locator('main article', { hasText: mara.text })
		.getByRole('link', { name: mara.author })
		.click();
	await expect(page).toHaveURL(/\?section=quotes&author=Mara\+Quill#quotes$/);
	await expect(shown).toHaveCount(1);
	await expect(page.getByRole('main')).toContainText(
		en.PAGES.BROWSE.QUOTES_BY.replace('{{author}}', mara.author)
	);

	// Type This: the typing page, that quote
	await page
		.getByRole('link', { name: new RegExp(`^${en.PAGES.BROWSE.TYPE_THIS}: `) })
		.click();
	await expect(page).toHaveURL(new RegExp(`\\?kind=quote&id=${mara._id}$`));
	await expect
		.poll(() =>
			page
				.locator('main [data-index]')
				.evaluateAll((chars) => chars.map((char) => char.textContent).join(''))
		)
		.toBe(mara.text);
});

test('the French page writes the categories and dates in French', async ({
	page,
}) => {
	await stubArticleList(page);
	await page.goto('/fr/browse/');

	const first = page.locator('main article').first();
	await expect(first).toContainText(`${fr.CATEGORY.WORLD} · 27 mars 2026`);
	await expect(
		page.getByRole('link', { name: fr.CATEGORY.BUSINESS })
	).toHaveAttribute('href', '/fr/browse/?category=business');
});
