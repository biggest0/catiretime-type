import { expect, test, type Page } from '@playwright/test';

import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubArticle,
	stubArticleList,
	stubDrillLessons,
	stubPassage,
	stubQuote,
	stubQuoteList,
	stubWorkPassages,
	stubWorks,
	TEST_ARTICLE,
	TEST_DRILLS,
	TEST_PASSAGES,
	TEST_QUOTES,
} from './support/stubApi';
import { spaceBetween } from './support/layout';

// Browse's News section (plan 11f): the navigator, the categories, a page
// of articles and the pages, each in the address; where focus and the
// scroll go after each; and Type This opening an article on the typing page.
// Its Quotes section (12.5i), the navigator switching to it; its Prose and
// Poems (12.5i-2): their works, then a work's passages.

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

test("a quote's credit: its translator in its title, before the year, the author alone, its line only on hover (owner, after 12.5i-2: A)", async ({
	page,
}) => {
	await stubQuoteList(page);
	const translated = TEST_QUOTES[1];
	await page.goto('/browse/?section=quotes');
	const card = page.locator('main article', { hasText: translated.text });

	await expect(card.getByRole('heading', { level: 3 })).toHaveText(
		`${translated.work_title}, ${en.TYPING.CREDIT_TRANSLATOR.replace('{{translator}}', translated.translator)} (${translated.year})`
	);
	const author = card.getByRole('link', { name: translated.author });
	await expect(author.locator('xpath=..')).toHaveText(translated.author);
	await expect(author).toHaveCSS('text-decoration-line', 'none');
	await author.hover();
	await expect(author).toHaveCSS('text-decoration-line', 'underline');
});

test("a quote's tags: each in a subtle box, no line, 12 px under the quote (owner, after 12.5i-2)", async ({
	page,
}) => {
	await stubQuoteList(page);
	const [mara] = TEST_QUOTES;
	await page.goto('/browse/?section=quotes');
	const card = page.locator('main article', { hasText: mara.text });
	const list = card.getByRole('list', { name: en.PAGES.BROWSE.QUOTE_TAGS });
	const tags = list.getByRole('link');

	await expect(tags).toHaveText([...mara.tags]);
	const time = tags.and(page.getByRole('link', { name: 'time', exact: true }));
	// a box: a fill of its own, unlike the card's
	const fill = await time.evaluate(
		(node) => getComputedStyle(node).backgroundColor
	);
	const cardFill = await card.evaluate((node) => {
		let element: Element | null = node;
		while (element) {
			const colour = getComputedStyle(element).backgroundColor;
			if (colour !== 'rgba(0, 0, 0, 0)') return colour;
			element = element.parentElement;
		}
		return null;
	});
	expect(fill).not.toBe('rgba(0, 0, 0, 0)');
	expect(fill).not.toBe(cardFill);
	await expect(time).toHaveCSS('text-decoration-line', 'none');
	await time.hover();
	await expect(time).toHaveCSS('text-decoration-line', 'none');
	// the row a bit apart from the quote (owner: "space the tag line a bit
	// more"), where an article's details are 4 px under its title
	expect(
		await spaceBetween(card.locator('blockquote'), list.locator('xpath=..'))
	).toBe(12);
});

test("a line under the navigator, the header line's own, between Browse's top and the section shown (owner, after 12.5i-2c)", async ({
	page,
}) => {
	await stubArticleList(page);
	await page.goto('/browse/');
	const nav = page.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS });
	await expect(nav).toBeVisible();

	// the header's line: the element in it with a 2 px bottom border
	const headerLine = await page.getByRole('banner').evaluate((banner) => {
		const lined = [banner, ...banner.querySelectorAll('*')].find(
			(element) => getComputedStyle(element).borderBottomWidth === '2px'
		);
		return lined ? getComputedStyle(lined).borderBottomColor : null;
	});
	const line = await nav.evaluate((node) => {
		const style = getComputedStyle(node.parentElement!);
		return {
			width: style.borderBottomWidth,
			colour: style.borderBottomColor,
		};
	});
	expect(line).toEqual({ width: '2px', colour: headerLine });

	// as wide as the sections' column (owner, after 12.5i-2c: "just the width
	// of the column of the sections"), the navigator 12 px above it ("a
	// closer tie"), the section's heading below it
	const top = nav.locator('xpath=..');
	const news = page.getByRole('heading', {
		level: 2,
		name: en.PAGES.BROWSE.ARTICLE.TITLE,
	});
	const topBox = (await top.boundingBox())!;
	const navBox = (await nav.boundingBox())!;
	const newsBox = (await news.boundingBox())!;
	const sectionBox = (await news.locator('xpath=..').boundingBox())!;
	expect(topBox.x).toBe(sectionBox.x);
	expect(topBox.width).toBe(sectionBox.width);
	// its bottom less the 2 px line is the navigator's room under it
	expect(
		Math.round(topBox.y + topBox.height - 2 - (navBox.y + navBox.height))
	).toBe(12);
	expect(topBox.y + topBox.height).toBeLessThan(newsBox.y);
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

/** "Notes from the Third Floor": two passages, the second with no title. */
const NOTES = TEST_PASSAGES[0];

test("Prose lists its works, each with its first passage, Read More opening it; a work's passages from its title, in order, its heading focused and in view; a passage typed from Type This (owner, 12.5i-2: 1a, 3a; 12.5i-2b: 2a; 12.5i-2c)", async ({
	page,
}) => {
	await stubWorks(page);
	await stubWorkPassages(page);
	await stubPassage(page);
	await page.goto('/browse/');

	await page
		.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
		.getByRole('link', { name: en.TYPING.KIND_PROSE })
		.click();
	await expect
		.poll(() => titlesShown(page))
		.toEqual(['Letters to the Fourth Floor', NOTES.work_title]);
	// each work's first passage, to read and type (2a); Read More where it
	// was cut (12.5i-2c)
	const [letters, notes] = await page.locator('main article').all();
	await expect(letters).toContainText(TEST_PASSAGES[1].paragraphs[0]);
	await expect(letters.getByRole('button')).toHaveCount(0);
	await expect(notes).toContainText(NOTES.paragraphs[0]);
	await expect(notes).not.toContainText(NOTES.paragraphs[1]);
	// Read More: the whole passage in the excerpt's place, Show Less back
	const toggle = notes.getByRole('button');
	await expect(toggle).toHaveText(en.PAGES.BROWSE.READ_MORE);
	await toggle.click();
	await expect(notes).toContainText(NOTES.paragraphs[1]);
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(toggle).toHaveText(en.PAGES.BROWSE.SHOW_LESS);
	await toggle.click();
	await expect(notes).not.toContainText(NOTES.paragraphs[1]);
	await expect(toggle).toHaveText(en.PAGES.BROWSE.READ_MORE);
	// its count, what says there's more (owner, after 12.5i-2b), right
	// after its title, on its line ("put it right after the title")
	const count = notes.locator('h3 + span');
	await expect(count).toHaveText(
		en.PAGES.BROWSE.PASSAGE_COUNT_other.replace('{{count, number}}', '2')
	);
	const countBox = (await count.boundingBox())!;
	const titleBox = (await notes.locator('h3').boundingBox())!;
	const after = countBox.x - (titleBox.x + titleBox.width);
	expect(after).toBeGreaterThan(0);
	expect(after).toBeLessThanOrEqual(16);
	expect(countBox.y).toBeLessThan(titleBox.y + titleBox.height);
	expect(countBox.y + countBox.height).toBeGreaterThan(titleBox.y);
	await expect(
		notes.getByRole('link', {
			name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace(
				'{{title}}',
				NOTES.work_title
			),
		})
	).toHaveAttribute('href', `/?kind=prose&id=${NOTES._id}`);

	// its title: the link to its passages, the title's look until hovered
	// (owner, 12.5i-2c: "when users hover over the title, it should be
	// clickable")
	const title = notes.getByRole('link', {
		name: NOTES.work_title,
		exact: true,
	});
	await expect(title).toHaveCSS('text-decoration-line', 'none');
	await title.hover();
	await expect(title).toHaveCSS('text-decoration-line', 'underline');
	await title.click();

	const second = en.PAGES.BROWSE.PASSAGE_NUMBER.replace('{{number}}', '2');
	await expect(page).toHaveURL(
		new RegExp(`/browse/\\?section=prose&work=${NOTES.work_id}#prose$`)
	);
	await expect.poll(() => titlesShown(page)).toEqual([NOTES.title, second]);
	// the work's title the heading (owner, after 12.5i-2c), focused
	const heading = page.getByRole('heading', {
		level: 2,
		name: NOTES.work_title,
	});
	await expect(heading).toBeFocused();
	const top = await heading.evaluate(
		(element) => element.getBoundingClientRect().top
	);
	const headerBottom = await page
		.getByRole('banner')
		.evaluate((element) => element.getBoundingClientRect().bottom);
	expect(top).toBeGreaterThanOrEqual(headerBottom);
	// its author in the description's place, and the way back (owner,
	// after 12.5i-2c)
	await expect(page.getByText(en.TYPING.KIND_PROSE_HINT)).toHaveCount(0);
	await expect(heading.locator('xpath=following-sibling::p[1]')).toHaveText(
		NOTES.author
	);
	await expect(
		page.getByRole('link', { name: en.PAGES.BROWSE.BACK_TO_PROSE })
	).toHaveAttribute('href', '/browse/?section=prose#prose');

	await page
		.getByRole('link', {
			name: en.PAGES.BROWSE.TYPE_THIS_NAMED.replace('{{title}}', second),
		})
		.click();
	await expect(page).toHaveURL(
		new RegExp(`/\\?kind=prose&id=${TEST_PASSAGES[2]._id}$`)
	);
	await expect(page.locator('main [data-index="0"]')).toBeVisible();
});

test('Poems lists the books of poems, a book of one poem typed from its card, read whole line by line', async ({
	page,
}) => {
	await stubWorks(page);
	await stubPassage(page);
	await page.goto('/browse/?section=poems');

	await expect.poll(() => titlesShown(page)).toEqual(['Small Hours']);
	const card = page.locator('main article');
	const poem = TEST_PASSAGES[3];
	await expect(card).toContainText(poem.paragraphs[0].split('\n')[0]);
	// one poem: its count says so; its title and Type This its two links
	await expect(card.locator('h3 + span')).toHaveText(
		en.PAGES.BROWSE.POEM_COUNT_one.replace('{{count, number}}', '1')
	);
	await expect(card.getByRole('link')).toHaveCount(2);
	await expect(
		card.getByRole('link', { name: /^Type This: Small Hours/ })
	).toHaveAttribute('href', `/?kind=poem&id=${poem._id}`);

	// Read More: the poem whole, each line its own, each stanza apart
	await card.getByRole('button').click();
	// a line only the whole poem has (the excerpt holds the first stanza)
	await expect(card).toContainText(poem.paragraphs[1].split('\n')[1]);
	const stanza = card.locator('p', { hasText: 'The kettle sings at six,' });
	expect(await stanza.evaluate((node) => (node as HTMLElement).innerText)).toBe(
		poem.paragraphs[0]
	);
});

test("Drills lists the lessons 10 a page, the backend's after the twenty, each read whole from Read More and typed as written (owner, 12.5i-3: 1b, 2a, 3a)", async ({
	page,
}) => {
	await stubDrillLessons(page);
	// News, where Browse opens, with its cards: unstubbed, its request
	// reached whatever answered at the test build's API address
	await stubArticleList(page);
	await page.goto('/browse/');

	await page
		.getByRole('navigation', { name: en.PAGES.BROWSE.SECTIONS })
		.getByRole('link', { name: en.TYPING.KIND_DRILL })
		.click();
	await expect(page).toHaveURL(/\/browse\/\?section=drills$/);
	// 1b: 10 a page, numbered from 1. Waited for by the first lesson's
	// title, not a count: the address changes at the click and the switch
	// is drawn a moment later, so until then News's 10 cards pass a count
	// (failed so in a full run, Chromium; 2 runs in 5 with its CPU slowed
	// 20 times)
	await expect(
		page.getByRole('heading', { level: 3, name: /^1\. / })
	).toBeVisible();
	await expect.poll(() => titlesShown(page)).toHaveLength(10);
	const titles = await titlesShown(page);
	expect(titles[0]).toMatch(/^1\. /);
	expect(titles[9]).toMatch(/^10\. /);
	// 3a: the lesson as written
	const first = page.locator('main article').first();
	await expect(first.getByRole('link', { name: /^Type This/ })).toHaveAttribute(
		'href',
		'/?kind=drill&id=1'
	);

	// the last page: the backend's, numbered on from the twenty
	await page.goto('/browse/?section=drills&page=3');
	const [brackets, plus] = TEST_DRILLS;
	await expect
		.poll(() => titlesShown(page))
		.toEqual([`21. ${brackets.title.en}`, `22. ${plus.title.en}`]);
	// 2a: its first paragraph, Read More for the rest, from the lesson itself
	const card = page.locator('main article').first();
	await expect(card).toContainText(brackets.paragraphs[0]);
	await expect(card).not.toContainText(brackets.paragraphs[1]);
	await card.getByRole('button').click();
	await expect(card).toContainText(brackets.paragraphs[1]);
	// a lesson of one paragraph: nothing to open
	await expect(
		page.locator('main article').nth(1).getByRole('button')
	).toHaveCount(0);

	// typed from Type This
	await card.getByRole('link', { name: /^Type This/ }).click();
	await expect(page).toHaveURL(
		new RegExp(`/\\?kind=drill&id=${brackets._id}$`)
	);
	await expect(page.locator('main [data-index="0"]')).toBeVisible();
});

test("a language switch keeps a work's passages in its own language, at the French address", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	const asked = await stubWorkPassages(page);
	await stubWorks(page);
	await page.goto(`/browse/?section=prose&work=${NOTES.work_id}`);
	await expect.poll(() => titlesShown(page)).toHaveLength(2);

	await page.getByRole('button', { name: en.COMMON.LANGUAGE }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page).toHaveURL(
		new RegExp(`/fr/browse/\\?section=prose&work=${NOTES.work_id}$`)
	);
	// the work's own title still, the page's words French
	await expect(
		page.getByRole('heading', { level: 2, name: NOTES.work_title })
	).toBeVisible();
	await expect(
		page.getByRole('link', { name: fr.PAGES.BROWSE.BACK_TO_PROSE })
	).toBeVisible();
	expect(await titlesShown(page)).toEqual([
		NOTES.title,
		fr.PAGES.BROWSE.PASSAGE_NUMBER.replace('{{number}}', '2'),
	]);
	expect(asked().every((url) => url.searchParams.get('lang') === 'en')).toBe(
		true
	);
});
