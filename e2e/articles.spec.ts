import {
	expect,
	test,
	type Locator,
	type Page,
	type Route,
} from '@playwright/test';

import { APP_SETTING } from '../src/constants/keys';
import { TYPING_QUERY } from '../src/constants/routes';
import { PARENT_SITE } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubArticle,
	stubRandomArticles,
	TEST_ARTICLE,
	TEST_ARTICLES,
} from './support/stubApi';
import { clickNext, homeAddress } from './support/home';
import { findTabKey } from './support/keyboard';
import { spaceBetween } from './support/layout';

// An article on the typing page, from its address (plan 11d): loaded in the
// page's language and typed, credited under the text; and what takes the
// text's place while it loads, when it isn't found, or when loading fails.
// Random articles fill what the address's can't give, written into it
// (plan 11g-2).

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

/** The second and third of the fake backend's articles. */
const [, SECOND, THIRD] = TEST_ARTICLES;

/**
 * The typing page's address for a run of articles.
 *
 * @param ids - The run's articles.
 * @returns E.g. `/?kind=article&id=A,B`.
 */
const runAddress = (...ids: string[]) =>
	`/?${TYPING_QUERY.KIND}=article&${TYPING_QUERY.ID}=${ids.join(',')}`;

/**
 * Saves the Paragraphs setting before the page loads, as a visitor's choice
 * is.
 *
 * @param page - The test's page.
 * @param count - Paragraphs a run takes.
 */
async function saveParagraphs(page: Page, count: number) {
	await page.addInitScript(
		([key, paragraphs]) =>
			localStorage.setItem(
				key,
				JSON.stringify({ typing: { paragraphsPerRun: paragraphs } })
			),
		[APP_SETTING, count] as const
	);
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

test('an article from the address is typed, credited to Çatire Time above it, in the line under the row (owner, 0.7.1)', async ({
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
	// no underline at rest, one on hover (owner, 0.7.1: "remove the
	// underline of Catire Time"); the new-tab icon after it stays
	await expect(credit).toHaveCSS('text-decoration-line', 'none');
	await credit.hover();
	await expect(credit).toHaveCSS('text-decoration-line', 'underline');
	await expect(credit.locator('svg')).toBeVisible();
	// above the text, in the kind's description's place (owner, 0.7.1)
	const window = page
		.locator('main [aria-hidden="true"].overflow-hidden')
		.filter({ has: page.locator('[data-index]') });
	expect(await spaceBetween(credit.locator('..'), window)).toBeGreaterThan(0);
	await expect(
		page.getByText(
			en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
		)
	).toBeHidden();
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

test('a failed load offers a Practice text, which needs no server (owner, 11g-2: 2b)', async ({
	page,
}) => {
	await stubArticle(page, {
		status: 500,
		error: 'Internal server error',
		code: 'INTERNAL_ERROR',
	});
	await page.goto(ARTICLE_ADDRESS);

	await expect(statusLine(page, en.TYPING.ARTICLE_LOAD_ERROR)).toBeVisible();
	await page.getByRole('link', { name: en.TYPING.TYPE_PRACTICE }).click();

	await expect(page).toHaveURL(homeAddress());
	await expect(page.getByRole('textbox')).toBeAttached();
	expect(await drawnText(page)).not.toBe('');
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

test('Next goes on through the article, then to a random one, its id written in; Back returns (plan 11e, 11g-2)', async ({
	page,
}) => {
	await stubArticle(page);
	const random = await stubRandomArticles(page);
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	// one paragraph a run, by default
	expect(await drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);

	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[0]);
	await clickNext(page);

	await expect(page).toHaveURL(/[?&]from=2(&|$)/);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[1]);

	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[1]);
	await clickNext(page);

	// past the article's last paragraph: a random one, the article typed
	// left out, its id written into the address. Wait for its text to be
	// drawn, not just for the address: the address changes at once, and
	// the page draws a moment later (a navigation is a transition)
	await expect(page).toHaveURL(runAddress(SECOND.id));
	await expect.poll(() => drawnText(page)).toBe(SECOND.paragraphs.en[0]);
	expect(random()).toHaveLength(1);
	expect(random()[0].searchParams.get('exclude')).toBe(TEST_ARTICLE.id);

	// Back: the article's second paragraph again (the address with none was
	// rewritten in place, so Back skips it)
	await page.goBack();
	await expect(page).toHaveURL(/[?&]from=2(&|$)/);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[1]);
});

test('an address with no article gets a random one, written in; a reload asks no more (plan 11g-2)', async ({
	page,
}) => {
	const byId = await stubArticle(page);
	const random = await stubRandomArticles(page);
	await page.goto(`/?${TYPING_QUERY.KIND}=article`);

	await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id));
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);
	expect(random()[0].searchParams.get('lang')).toBe('en');
	expect(random()[0].searchParams.get('count')).toBe('1');
	// the random one is read from where it was put: no request by its id
	expect(byId()).toHaveLength(0);

	await page.reload();

	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);
	expect(random()).toHaveLength(1);
	expect(byId()).toHaveLength(1);
});

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`a run of 3 paragraphs goes on into a random article, both credited on one line, nothing moving, at ${viewport.width} px (owner, 11g: 5a; 0.7.1)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await saveParagraphs(page, 3);
		await stubArticle(page);
		await stubRandomArticles(page);
		// the first random request held, to measure the page before the
		// text; the route added last runs first (Playwright's order)
		let held: Route | undefined;
		let randomCalls = 0;
		await page.route(
			(url) => url.pathname === '/api/articles/random',
			(route) => {
				randomCalls += 1;
				if (randomCalls > 1) return route.fallback();
				held = route;
			}
		);
		await page.goto(ARTICLE_ADDRESS);
		const gear = page.getByRole('button', { name: en.TYPING.SETTINGS });
		const loading = statusLine(page, en.TYPING.ARTICLE_LOADING);
		await expect(loading).toBeVisible();
		await expect.poll(() => held !== undefined).toBe(true);
		const gearBefore = await gear.boundingBox();
		const textBefore = await loading.boundingBox();

		await held!.fallback();

		await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id, SECOND.id));
		await expect
			.poll(() => drawnText(page))
			// a space where a paragraph ends: the default since 12.9
			.toBe([...TEST_ARTICLE.paragraphs.en, SECOND.paragraphs.en[0]].join(' '));

		// nothing on screen moved as the text arrived: the credit took the
		// kind's description's place, one line for one (owner, 11d: 1a)
		const window = page
			.locator('main [aria-hidden="true"].overflow-hidden')
			.filter({ has: page.locator('[data-index]') });
		expect((await gear.boundingBox())!.y).toBeCloseTo(gearBefore!.y, 0);
		expect((await window.boundingBox())!.y).toBeCloseTo(textBefore!.y, 0);

		// "From Çatire Time: A · B", each title a link to its article
		const links = [TEST_ARTICLE, SECOND].map((article) =>
			page.getByRole('link', {
				name: en.TYPING.CREDIT_LINK.replace(
					'{{title}}',
					article.title.en
				).replace('{{publisher}}', PARENT_SITE.name),
			})
		);
		for (const [index, article] of [TEST_ARTICLE, SECOND].entries()) {
			await expect(links[index]).toHaveAttribute(
				'href',
				`${PARENT_SITE.url}/article/${article.id}`
			);
		}
		const line = links[0].locator('..');
		await expect(line).toHaveText(
			`${en.TYPING.CREDIT_FROM_SEVERAL.replace('{{publisher}}', PARENT_SITE.name)} ${TEST_ARTICLE.title.en} · ${SECOND.title.en}`
		);
		const box = await line.boundingBox();
		const lineHeight = await line.evaluate((p) =>
			parseFloat(getComputedStyle(p).lineHeight)
		);
		const titleCut = (link: (typeof links)[number]) =>
			link
				.locator('span')
				.first()
				.evaluate((span) => getComputedStyle(span).textOverflow === 'ellipsis');
		// one line on every screen, a title cut where it would wrap (owner,
		// 0.7.1: above the text, a second line would move it)
		expect(box!.height).toBeLessThanOrEqual(lineHeight + 1);
		for (const link of links) expect(await titleCut(link)).toBe(true);
		// on a phone the long second title is cut: the line keeps to the screen
		expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width - 16 + 0.5);

		// Next goes on in the second article, then a random one fills the run
		await page.keyboard.type(
			[...TEST_ARTICLE.paragraphs.en, SECOND.paragraphs.en[0]].join('\n')
		);
		await clickNext(page);
		await expect(page).toHaveURL(
			`${runAddress(SECOND.id, THIRD.id)}&${TYPING_QUERY.FROM}=2`
		);
		await expect
			.poll(() => drawnText(page))
			.toBe([SECOND.paragraphs.en[1], ...THIRD.paragraphs.en].join(' '));
	});
}

test('News chosen from the row gives a random article, focus kept there; a letter then goes to the text, the kind kept (plan 11g-3a)', async ({
	page,
}) => {
	await stubArticle(page);
	await stubRandomArticles(page);
	await page.goto(`/?${TYPING_QUERY.KIND}=practice&${TYPING_QUERY.ID}=1`);
	const kind = page.getByRole('combobox', { name: en.TYPING.KIND });
	await expect(kind).toHaveText(en.TYPING.KIND_PRACTICE);

	// the app's own list (owner, 0.7.1): open it, then pick News
	await kind.click();
	await page.getByRole('option', { name: en.TYPING.KIND_ARTICLE }).click();

	await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id));
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);
	await expect(kind).toHaveText(en.TYPING.KIND_ARTICLE);
	await expect(kind).toBeFocused();
	await expect(page.locator('main')).toContainText(
		en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
	);

	// "P", as Practice starts: a dropdown would switch to it by its letter;
	// here it's typed into the text (wrong: the text starts with "T")
	await page.keyboard.press('P');

	await expect(page.locator('main [data-index="0"]')).toHaveClass(
		/text-typing-incorrect/
	);
	await expect(kind).toHaveText(en.TYPING.KIND_ARTICLE);
	await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id));
	await expect(page.getByRole('textbox')).toBeFocused();
});

test('the kind chosen with the keyboard: the down arrow opens the list on the kind shown, a letter moves in it, Enter chooses, focus back on the dropdown (0.7.1)', async ({
	page,
}) => {
	await stubArticle(page);
	await stubRandomArticles(page);
	await page.goto(`/?${TYPING_QUERY.KIND}=practice&${TYPING_QUERY.ID}=1`);
	const kind = page.getByRole('combobox', { name: en.TYPING.KIND });
	const practice = page.getByRole('option', { name: en.TYPING.KIND_PRACTICE });
	const news = page.getByRole('option', { name: en.TYPING.KIND_ARTICLE });
	await kind.focus();

	// the W3C's select-only combobox: the down arrow opens it, on the kind
	// shown, each with what it is
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('listbox')).toBeVisible();
	await expect(practice).toBeFocused();
	await expect(news).toHaveAccessibleDescription(
		en.TYPING.KIND_ARTICLE_HINT.replace('{{parentSite}}', PARENT_SITE.name)
	);

	// in the open list a letter moves to the kind it starts, and isn't typed
	// into the text
	await page.keyboard.press('n');
	await expect(news).toBeFocused();
	await expect(page.locator('main [data-index="0"]')).toHaveClass(
		/text-typing-pending/
	);

	await page.keyboard.press('Enter');

	await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id));
	await expect(page.getByRole('listbox')).toBeHidden();
	await expect(kind).toHaveText(en.TYPING.KIND_ARTICLE);
	await expect(kind).toBeFocused();
});

test('New Text gives another article, focus kept on it; Back returns (plan 11g-3a)', async ({
	page,
}) => {
	await stubArticle(page);
	await stubRandomArticles(page);
	await page.goto(ARTICLE_ADDRESS);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);

	const newText = page.getByRole('link', { name: en.TYPING.NEW_TEXT });
	await newText.focus();
	await page.keyboard.press('Enter');

	// the one typed left out: the next of the fake backend's
	await expect(page).toHaveURL(runAddress(SECOND.id));
	await expect.poll(() => drawnText(page)).toBe(SECOND.paragraphs.en[0]);
	await expect(newText).toBeFocused();

	await page.goBack();
	await expect(page).toHaveURL(ARTICLE_ADDRESS);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);
});

test('a search of the news types a match, focus in the text; Next keeps the search (plan 11g-3b)', async ({
	page,
}) => {
	await stubArticle(page);
	const random = await stubRandomArticles(page);
	await page.goto(ARTICLE_ADDRESS);
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);

	const field = page.getByRole('searchbox', { name: en.TYPING.SEARCH_ARTICLE });
	await field.fill('owl');
	await field.press('Enter');

	await expect(page).toHaveURL(
		`${runAddress(THIRD.id)}&${TYPING_QUERY.SEARCH}=owl`
	);
	await expect.poll(() => drawnText(page)).toBe(THIRD.paragraphs.en[0]);
	expect(random().at(-1)!.searchParams.get('q')).toBe('owl');
	// focus in the text once it came (owner, 11g: 3a): the next key types
	await expect(page.getByRole('textbox')).toBeFocused();
	// the field stays about 320 px wide, beside the kind (owner, 0.7.1),
	// with a search on too
	expect((await page.getByRole('search').boundingBox())!.width).toBeCloseTo(
		320,
		0
	);
	await page.keyboard.type(THIRD.paragraphs.en[0]);

	await expect(
		page.getByRole('link', { name: en.TYPING.NEXT })
	).toHaveAttribute('href', `${runAddress(THIRD.id)}&from=2&q=owl`);
});

test('no article matches: the message, and Clear the search gives a text (plan 11g-3b: 4a)', async ({
	page,
}) => {
	await stubArticle(page);
	await stubRandomArticles(page);
	await page.goto(`/?${TYPING_QUERY.KIND}=article&${TYPING_QUERY.SEARCH}=zzzz`);

	await expect(
		statusLine(page, en.TYPING.NO_MATCH_ARTICLE.replace('{{search}}', 'zzzz'))
	).toBeVisible();
	await expect(
		page.getByRole('searchbox', { name: en.TYPING.SEARCH_ARTICLE })
	).toHaveValue('zzzz');

	await page.getByRole('link', { name: en.TYPING.SEARCH_CLEAR }).click();

	await expect(page).toHaveURL(runAddress(TEST_ARTICLE.id));
	await expect.poll(() => drawnText(page)).toBe(TEST_ARTICLE.paragraphs.en[0]);
});

test('on a phone, the search opens in the row’s place; ✕ closes it, focus back on its button (owner, 11g-3b: 2a)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await stubArticle(page);
	await stubRandomArticles(page);
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	const kind = page.getByRole('combobox', { name: en.TYPING.KIND });
	const field = page.getByRole('searchbox', { name: en.TYPING.SEARCH_ARTICLE });
	const open = page.getByRole('button', {
		name: en.TYPING.SEARCH,
		expanded: false,
	});
	await expect(field).toBeHidden();
	await expect(kind).toBeVisible();

	await open.click();

	await expect(field).toBeVisible();
	await expect(field).toBeFocused();
	await expect(kind).toBeHidden();
	await expect(
		page.getByRole('button', { name: en.TYPING.SETTINGS })
	).toBeHidden();

	await page.getByRole('button', { name: en.TYPING.SEARCH_CLOSE }).click();

	await expect(field).toBeHidden();
	await expect(kind).toBeVisible();
	await expect(open).toBeFocused();

	// a search: the field stays, showing it, with ✕ to clear it
	await open.click();
	await field.fill('dog');
	await field.press('Enter');
	await expect(page).toHaveURL(
		`${runAddress(SECOND.id)}&${TYPING_QUERY.SEARCH}=dog`
	);
	await expect(field).toHaveValue('dog');
	await expect(field).toBeVisible();
	await expect(page.getByRole('textbox')).toBeFocused();
	await page.getByRole('button', { name: en.TYPING.SEARCH_CLEAR }).click();
	await expect(page).not.toHaveURL(/[?&]q=/);
	await expect(kind).toBeVisible();
});

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`the text spans the page as the header does, with room above it and before Restart, at ${viewport.width} px (owner, after 11g-3b; 0.7.1)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await stubArticle(page);
		await page.goto(ARTICLE_ADDRESS);
		await expect(page.getByRole('textbox')).toBeAttached();

		// as wide as the header's column, its line edge to edge: the header's
		// box less its padding
		const window = page
			.locator('main [aria-hidden="true"].overflow-hidden')
			.filter({ has: page.locator('[data-index]') });
		const [text, bar] = await Promise.all([
			window.boundingBox(),
			page
				.getByRole('banner')
				.locator(':scope > div')
				.evaluate((column) => {
					const box = column.getBoundingClientRect();
					const style = getComputedStyle(column);
					const left = parseFloat(style.paddingLeft);
					const right = parseFloat(style.paddingRight);
					return { x: box.x + left, width: box.width - left - right };
				}),
		]);
		expect(text!.x).toBeCloseTo(bar.x, 0);
		expect(text!.width).toBeCloseTo(bar.width, 0);

		// room between the text's line (the credit since 0.7.1) and the
		// text, and between the text's rows (the bar, the length) and
		// Restart
		const credit = page
			.getByRole('link', {
				name: en.TYPING.CREDIT_LINK.replace(
					'{{title}}',
					TEST_ARTICLE.title.en
				).replace('{{publisher}}', PARENT_SITE.name),
			})
			.locator('..');
		// three times the room from tablet width (owner, 2026-12-27: "about
		// 3x more"); on a phone as before, so the text stays above the keyboard
		const wide = viewport.width >= 768;
		expect(await spaceBetween(credit, window)).toBeGreaterThanOrEqual(
			wide ? 72 : 24
		);
		const length = page.getByText(/^\d+ words/);
		const restart = page.getByRole('button', { name: en.TYPING.RESTART });
		expect(await spaceBetween(length, restart)).toBeGreaterThanOrEqual(
			wide ? 120 : 40
		);
	});
}

for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`the choices are in the header's bar under the brand row, no line under it, the text's line just below, at ${viewport.width} px (owner, 0.7.1, 12.5j-2)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await page.goto('/?kind=practice&id=1');
		await expect(page.getByRole('textbox')).toBeAttached();
		const wide = viewport.width >= 768;
		const banner = page.getByRole('banner');
		const bar = banner.locator('[data-page-bar]');

		// in the header's bar: the kind, the search (behind 🔍 on a phone)
		// and the gear
		await expect(
			bar.getByRole('combobox', { name: en.TYPING.KIND })
		).toBeVisible();
		await expect(
			wide
				? bar.getByRole('search')
				: bar.getByRole('button', { name: en.TYPING.SEARCH, exact: true })
		).toBeVisible();
		await expect(
			bar.getByRole('button', { name: en.TYPING.SETTINGS })
		).toBeVisible();
		// under the brand row, the header ending with it
		const brandRow = banner.locator(':scope > div > div').first();
		const [row, barBox, header] = await Promise.all([
			brandRow.boundingBox(),
			bar.boundingBox(),
			banner.boundingBox(),
		]);
		expect(barBox!.y).toBeCloseTo(row!.y + row!.height, 0);
		expect(barBox!.y + barBox!.height).toBeCloseTo(
			header!.y + header!.height,
			0
		);
		// no line under the bar, so the choices read as part of the typing
		// under them; the brand row's line stays above the bar (owner, 12.5j-2)
		await expect(bar).toHaveCSS('border-bottom-width', '0px');
		await expect(brandRow).toHaveCSS('border-bottom-width', '2px');

		// the text's line in the page, 8 px under the header, just below the
		// choices ("the description should be closer under the control bar",
		// 12.5j-2; 24 px from 0.7.1); on a phone, Practice's Words and
		// Seconds (12.13e) on a line of their own first, 8 px under the
		// header, the text's line 8 px under them
		const line = page.getByRole('main').getByText(en.TYPING.KIND_PRACTICE_HINT);
		if (wide) {
			expect(await spaceBetween(banner, line)).toBe(8);
		} else {
			const choices = page
				.getByRole('main')
				.getByRole('group', { name: en.TYPING.WORDS_CHOICE });
			expect(await spaceBetween(banner, choices)).toBe(8);
			expect(await spaceBetween(choices, line)).toBe(8);
		}
		const window = page
			.locator('main [aria-hidden="true"].overflow-hidden')
			.filter({ has: page.locator('[data-index]') });
		if (wide) {
			// from md, the run (the text to Restart) in the middle of the room
			// under the line, which keeps 72 px at least, and above the
			// keyboard shortcuts, 16 px at least (12.11)
			const [lineBox, text, restart, shortcuts] = await Promise.all([
				line.boundingBox(),
				window.boundingBox(),
				page.getByRole('button', { name: en.TYPING.RESTART }).boundingBox(),
				page.getByRole('region', { name: en.TYPING.SHORTCUTS }).boundingBox(),
			]);
			const above = text!.y - (lineBox!.y + lineBox!.height) - 72;
			const below = shortcuts!.y - 16 - (restart!.y + restart!.height);
			expect(above).toBeGreaterThan(0);
			expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
		} else {
			// on a phone right under it, above the keyboard
			expect(await spaceBetween(line, window)).toBe(24);
		}

		// on a page with no choices, the header is the brand row alone
		await banner.getByRole('button', { name: en.NAVIGATION.MENU }).click();
		await page
			.getByRole('dialog', { name: en.NAVIGATION.MENU_LABEL })
			.getByRole('link', { name: en.NAVIGATION.BROWSE })
			.click();
		await expect(page).toHaveURL(/\/browse\/$/);
		await expect(bar).toBeHidden();
		const [rowAfter, headerAfter] = await Promise.all([
			brandRow.boundingBox(),
			banner.boundingBox(),
		]);
		expect(headerAfter!.height).toBeCloseTo(rowAfter!.height, 0);
	});
}

// News' paragraphs in the toolbar (owner, 12.13: "if news is selected, it
// should have another selection bar there that lets users pick 1 2 3 4
// paragraphs"): in the header's bar's row where the closed box fits (owner,
// 12.13a: "Row where it fits"), 8 px after the item before it, as the search
// after the kind, the header as tall as before; opened, where it doesn't fit
// beside the rest (375 px), it takes the row until closed
for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 1024, height: 800 },
	{ width: 768, height: 1024 },
	{ width: 375, height: 667 },
]) {
	test(`News' paragraphs, in the bar's row where they fit, at ${viewport.width} px; 2 chosen types two (owner, 12.13)`, async ({
		page,
	}) => {
		const tabKey = await findTabKey(page);
		await stubArticle(page);
		await page.setViewportSize(viewport);
		await page.goto(ARTICLE_ADDRESS);
		await expect(page.getByRole('textbox')).toBeAttached();
		const banner = page.getByRole('banner');
		const bar = banner.locator('[data-page-bar]');
		const paragraphs = bar.getByRole('group', {
			name: en.TYPING.SETTING_PARAGRAPHS,
		});
		await expect(paragraphs).toBeVisible();
		const phone = viewport.width < 768;
		const kind = page.getByRole('combobox', { name: en.TYPING.KIND });
		const gear = page.getByRole('button', { name: en.TYPING.SETTINGS });

		// 8 px after the search (the kind on a phone, the search hidden), as
		// the search after the kind; the header as tall as with none
		const before = phone ? kind : bar.getByRole('search');
		const [previous, group, header, kindBox] = await Promise.all([
			before.boundingBox(),
			paragraphs.boundingBox(),
			banner.boundingBox(),
			kind.boundingBox(),
		]);
		expect(group!.x - (previous!.x + previous!.width)).toBeCloseTo(8, 0);
		if (!phone) {
			expect(previous!.x - (kindBox!.x + kindBox!.width)).toBeCloseTo(8, 0);
		}
		expect(header!.height).toBeCloseTo(phone ? 106 : 108, 0);

		// closed, 1 shown (owner, 12.13a: "when clicked it'll expand out");
		// opened by keyboard (WebKit gives a clicked button no focus), focus
		// on 1, pressed; 2 chosen: it closes showing 2, focus back on it, and
		// the run takes the article's two paragraphs
		// the box's first button, open or closed
		const toggle = paragraphs.getByRole('button').first();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toHaveAccessibleName(
			`${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_1}`
		);
		await expect(paragraphs.getByRole('button')).toHaveCount(1);
		expect(await drawnText(page)).not.toContain(TEST_ARTICLE.paragraphs.en[1]);
		const [closedBox, gearClosed] = await Promise.all([
			paragraphs.boundingBox(),
			gear.boundingBox(),
		]);
		// the kind's colour read while it's shown (a phone's open choice hides
		// it, and a hidden element has no role to find it by)
		const colour = (element: Locator) =>
			element.evaluate((node) => getComputedStyle(node).color);
		const kindColour = await colour(kind);
		await toggle.focus();
		await page.keyboard.press('Enter');
		const one = paragraphs.getByRole('button', {
			name: en.TYPING.PARAGRAPHS_1,
		});
		const two = paragraphs.getByRole('button', {
			name: en.TYPING.PARAGRAPHS_2,
		});
		await expect(one).toHaveAttribute('aria-pressed', 'true');
		await expect(one).toBeFocused();

		// all its text in the kind's dropdown's colour (owner, 12.13a: "we'll
		// keep the text color the same"), the chosen number too
		expect(await colour(toggle)).toBe(kindColour);
		expect(await colour(one)).toBe(kindColour);
		expect(await colour(two)).toBe(kindColour);

		// open: wider, as tall, on one line
		const openBox = await paragraphs.boundingBox();
		expect(openBox!.width).toBeGreaterThan(closedBox!.width);
		expect(openBox!.height).toBeCloseTo(36, 0);
		if (phone) {
			// too wide beside the rest: it takes the row, the kind, the
			// search's button and the gear hidden until it closes
			await expect(kind).toBeHidden();
			await expect(gear).toBeHidden();
			await expect(
				page.getByRole('button', { name: en.TYPING.SEARCH })
			).toBeHidden();
			expect(openBox!.x + openBox!.width).toBeLessThanOrEqual(
				viewport.width - 16
			);
		} else {
			// beside the rest: the gear where it was, the box before it
			expect(await gear.boundingBox()).toEqual(gearClosed);
			expect(openBox!.x + openBox!.width).toBeLessThan(gearClosed!.x);
		}
		expect((await banner.boundingBox())!.height).toBeCloseTo(header!.height, 0);

		await page.keyboard.press(tabKey);
		await expect(two).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(toggle).toHaveAccessibleName(
			`${en.TYPING.SETTING_PARAGRAPHS} ${en.TYPING.PARAGRAPHS_2}`
		);
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toBeFocused();
		await expect(kind).toBeVisible();
		await expect(gear).toBeVisible();
		await expect
			.poll(() => drawnText(page))
			.toContain(TEST_ARTICLE.paragraphs.en[1]);
	});
}

// where the closed box doesn't fit in the row (320 px: the row leaves 82
// to 112 px for 141 to 155, measured), on a line of its own under the bar,
// 8 px above the credit, opening there
test("News' paragraphs at 320 px: under the bar, above the credit, opening in place (owner, 12.13a)", async ({
	page,
}) => {
	await stubArticle(page);
	await page.setViewportSize({ width: 320, height: 640 });
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	const banner = page.getByRole('banner');
	const paragraphs = page.getByRole('group', {
		name: en.TYPING.SETTING_PARAGRAPHS,
	});
	await expect(paragraphs).toBeVisible();

	await expect(banner.getByRole('group')).toHaveCount(0);
	const credit = page
		.getByRole('main')
		.getByText(`${en.TYPING.CREDIT_FROM} ${PARENT_SITE.name}`, {
			exact: true,
		});
	expect(await spaceBetween(paragraphs, credit)).toBe(8);

	// opened: in place on its line, the row as it was
	const toggle = paragraphs.getByRole('button').first();
	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(
		page.getByRole('combobox', { name: en.TYPING.KIND })
	).toBeVisible();
	const open = await paragraphs.boundingBox();
	expect(open!.x + open!.width).toBeLessThanOrEqual(320 - 16);
	expect(open!.height).toBeCloseTo(36, 0);
});

// narrowed, the paragraphs go below; widened again, back into the row (the
// owner's bug, found on Drills, 12.13c: the line below's box, as wide as
// the line, was measured in their place)
test("News' paragraphs go back into the row when the window widens again (12.13c)", async ({
	page,
}) => {
	await stubArticle(page);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	const inBar = page
		.getByRole('banner')
		.locator('[data-page-bar]')
		.getByRole('group', { name: en.TYPING.SETTING_PARAGRAPHS });
	await expect(inBar).toBeVisible();

	await page.setViewportSize({ width: 320, height: 900 });
	await expect(inBar).toHaveCount(0);

	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(inBar).toBeVisible();
});

// open, a letter typed goes to the text, which starts the run, and closes
// the choice, focus having left it (useTypeToFocus)
test("News' paragraphs: a letter typed while open goes to the text and closes them (owner, 12.13a)", async ({
	page,
}) => {
	await stubArticle(page);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(ARTICLE_ADDRESS);
	await expect(page.getByRole('textbox')).toBeAttached();
	const paragraphs = page.getByRole('group', {
		name: en.TYPING.SETTING_PARAGRAPHS,
	});
	const toggle = paragraphs.getByRole('button').first();
	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');

	await page.keyboard.type(TEST_ARTICLE.paragraphs.en[0][0]);

	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('textbox')).toBeFocused();
	await expect(page.locator('main [data-index="0"]')).toHaveClass(
		/text-typing-correct/
	);
});

// the keyboard shortcuts on the page (owner, 12.11: "in the space between
// the restart and new text buttons and the footer"; then, "lets space them
// apart a bit more ... How about we centre them instead"): from md at the
// bottom of the room under the run, on one line centred under the text,
// 48 px between them, 48 px above the footer; not on a phone, whose own
// keyboard has no Esc
for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 375, height: 667 },
]) {
	test(`the keyboard shortcuts under Restart, centred, spaced apart, just above the footer, at ${viewport.width} px (owner, 12.11)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await page.goto('/?kind=practice&id=1');
		await expect(page.getByRole('textbox')).toBeAttached();
		const shortcuts = page.getByRole('region', { name: en.TYPING.SHORTCUTS });

		if (viewport.width < 768) {
			await expect(shortcuts).toBeHidden();
			return;
		}
		await expect(shortcuts).toBeVisible();
		const window = page
			.locator('main [aria-hidden="true"].overflow-hidden')
			.filter({ has: page.locator('[data-index]') });
		const restart = page.getByRole('button', { name: en.TYPING.RESTART });
		expect(await spaceBetween(restart, shortcuts)).toBeGreaterThanOrEqual(16);
		// the room every page leaves above the footer: the section's 24 px
		// and the footer's own 24
		expect(await spaceBetween(shortcuts, page.getByRole('contentinfo'))).toBe(
			48
		);
		// one line: the first shortcut's keys and the last's on the same row
		// (read box by box: evaluateAll over these terms hung Firefox's page
		// in each of three runs, and the run with it, 12.11)
		const terms = shortcuts.locator('dt');
		const descriptions = shortcuts.locator('dd');
		await expect(terms).toHaveCount(3);
		const [text, first, firstSaid, second, last, lastSaid] = await Promise.all([
			window.boundingBox(),
			terms.first().boundingBox(),
			descriptions.first().boundingBox(),
			terms.nth(1).boundingBox(),
			terms.last().boundingBox(),
			descriptions.last().boundingBox(),
		]);
		expect(last!.y).toBeCloseTo(first!.y, 0);
		// centred under the text: as much room on either side
		const left = first!.x - text!.x;
		const right = text!.x + text!.width - (lastSaid!.x + lastSaid!.width);
		expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
		// apart: 48 px from one shortcut's description to the next one's keys
		expect(second!.x - (firstSaid!.x + firstSaid!.width)).toBeCloseTo(48, 0);
	});
}

/**
 * How far the page scrolls: its height beyond the window's.
 *
 * @param page - The test's page.
 * @returns The pixels, 0 for a page that fits.
 */
function scrollRoom(page: Page) {
	return page.evaluate(
		() => document.documentElement.scrollHeight - window.innerHeight
	);
}

// the page as tall as the window, header to footer, where the window has
// the room (owner, 12.5j-4: "fill the browser nicely vertically"; its
// least height its own, 2a: 715 px at 1280 with Extra Large text, the
// default since 12.9, 667 with Medium, measured with the keyboard
// shortcuts under the run, 12.11: 679 and 631 until then)
for (const viewport of [
	{ width: 1280, height: 900 },
	{ width: 1280, height: 720 },
	{ width: 375, height: 667 },
]) {
	test(`the typing page fills a ${viewport.width} × ${viewport.height} window, the footer at its bottom, nothing to scroll (owner, 12.5j-4: 1a, 2a)`, async ({
		page,
	}) => {
		await page.setViewportSize(viewport);
		await page.goto('/?kind=practice&id=1');
		await expect(page.getByRole('textbox')).toBeAttached();

		await expect.poll(() => scrollRoom(page)).toBe(0);
		const footer = await page.getByRole('contentinfo').boundingBox();
		expect(footer!.y + footer!.height).toBeCloseTo(viewport.height, 0);
	});
}

test('below its least height, at 1280 × 500, the typing page scrolls, its gaps kept (owner, 12.5j-4: 2a)', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 500 });
	await page.goto('/?kind=practice&id=1');
	await expect(page.getByRole('textbox')).toBeAttached();

	expect(await scrollRoom(page)).toBeGreaterThan(0);
	// the room under the text's line and above Restart at their least:
	// nothing squeezed to make it fit
	const line = page.getByRole('main').getByText(en.TYPING.KIND_PRACTICE_HINT);
	const window = page
		.locator('main [aria-hidden="true"].overflow-hidden')
		.filter({ has: page.locator('[data-index]') });
	expect(await spaceBetween(line, window)).toBe(72);
	const length = page.getByText(/^\d+ words/);
	const restart = page.getByRole('button', { name: en.TYPING.RESTART });
	expect(await spaceBetween(length, restart)).toBeGreaterThanOrEqual(120);
	expect(await spaceBetween(length, restart)).toBeLessThan(121);
});
