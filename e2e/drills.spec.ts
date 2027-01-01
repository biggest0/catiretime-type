import { expect, test, type Page } from '@playwright/test';

import { TYPING_QUERY } from '../src/constants/routes';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import { clickNext } from './support/home';
import {
	stubAnonymousVisitor,
	stubDrillLessons,
	TEST_DRILLS,
} from './support/stubApi';

// Drills on the typing page (plan 12.5e; owner, 2026-12-30: 1a the lesson's
// dropdown in the search's place, 2a lesson 1 first, 3a New Text the next
// lesson, 4a after the last back to lesson 1), a lesson typed as written,
// first seen in a browser here. The twenty built-in lessons can't be read
// from here (their file imports with `@/`, which the specs' type check
// can't resolve): their numbers and the drawn text stand for them.

/** The built-in lessons' own file, which only Drills loads (12.4a). */
const LESSONS_FILE = /\/assets\/drillLessons-[\w-]+\.js$/;

/**
 * The typing page's address for a lesson, as written.
 *
 * @param id - The lesson's id: a number, or a backend lesson's UUID.
 * @returns E.g. `/?kind=drill&id=7`.
 */
const lessonAddress = (id: string) =>
	`/?${TYPING_QUERY.KIND}=drill&${TYPING_QUERY.ID}=${id}`;

/**
 * The page's address for a lesson, as a pattern for `toHaveURL`.
 *
 * @param id - The lesson's id.
 * @returns A pattern ending in its query.
 */
const atLesson = (id: string) => new RegExp(`\\?kind=drill&id=${id}$`);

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
 * A backend lesson as drawn: its paragraphs, a space between them (where
 * a line ends, the default since 12.9; a ↵ with Enter chosen).
 *
 * @param lesson - One of `TEST_DRILLS`.
 * @returns The text drawn.
 */
const drawnLesson = (lesson: (typeof TEST_DRILLS)[number]) =>
	lesson.paragraphs.join(' ');

/**
 * The lesson's dropdown.
 *
 * @param page - The typing page.
 * @param name - Its name, in the page's language.
 * @returns Its locator.
 */
const lessonDropdown = (page: Page, name = en.TYPING.LESSON) =>
	page.getByRole('combobox', { name });

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
	await stubDrillLessons(page);
});

test('choosing Drills loads the lessons only then, and types lesson 1 as written, its number written in (owner, 12.5e: 1a, 2a)', async ({
	page,
}) => {
	const files: string[] = [];
	page.on('request', (request) => {
		if (LESSONS_FILE.test(new URL(request.url()).pathname)) {
			files.push(request.url());
		}
	});
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/?kind=practice&id=1');
	await expect(page.getByRole('textbox')).toBeAttached();
	// the first visit has no lessons' file
	expect(files).toEqual([]);

	await page.getByRole('combobox', { name: en.TYPING.KIND }).click();
	await page.getByRole('option', { name: en.TYPING.KIND_DRILL }).click();

	await expect(page).toHaveURL(atLesson('1'));
	await expect(lessonDropdown(page)).toHaveText(/^1\. /);
	await expect.poll(() => drawnText(page)).not.toBe('');
	expect(files).toHaveLength(1);
	// what Drills is, in the text's line; no search for a drill
	await expect(
		page.getByRole('main').getByText(en.TYPING.KIND_DRILL_HINT)
	).toBeVisible();
	await expect(page.getByRole('search')).toHaveCount(0);
});

test('a lesson chosen in its dropdown is typed, and Next goes to the next one', async ({
	page,
}) => {
	await page.goto(lessonAddress('1'));
	await expect.poll(() => drawnText(page)).not.toBe('');
	const first = await drawnText(page);

	await lessonDropdown(page).click();
	await page.getByRole('option', { name: /^7\. / }).click();

	await expect(page).toHaveURL(atLesson('7'));
	await expect.poll(() => drawnText(page)).not.toBe(first);
	const seventh = await drawnText(page);
	// typed at once, while the list still fades: its keys go to the text
	// (12.5e; they were lost then); lenient, the default: any key moves on
	await page.keyboard.type('x'.repeat(seventh.length));
	await clickNext(page);

	await expect(page).toHaveURL(atLesson('8'));
	await expect(lessonDropdown(page)).toHaveText(/^8\. /);
});

test("New Text goes to the next lesson, lesson 20 to the backend's first, its last back to lesson 1 (owner, 12.5e: 3a, 4a)", async ({
	page,
}) => {
	const [firstOfBackend, lastOfBackend] = TEST_DRILLS;
	await page.goto(lessonAddress('20'));
	await expect.poll(() => drawnText(page)).not.toBe('');

	await page.getByRole('link', { name: en.TYPING.NEW_TEXT }).click();

	await expect(page).toHaveURL(atLesson(firstOfBackend._id));
	await expect.poll(() => drawnText(page)).toBe(drawnLesson(firstOfBackend));
	await expect(lessonDropdown(page)).toHaveText('21. Round brackets');

	await page.goto(lessonAddress(lastOfBackend._id));
	await expect.poll(() => drawnText(page)).toBe(drawnLesson(lastOfBackend));
	await page.getByRole('link', { name: en.TYPING.NEW_TEXT }).click();

	await expect(page).toHaveURL(atLesson('1'));
});

test("with the backend's lessons failing, the twenty are still listed, and a backend lesson's address offers Try Again", async ({
	page,
}) => {
	await stubDrillLessons(page, true);
	await page.goto(lessonAddress('20'));
	await expect.poll(() => drawnText(page)).not.toBe('');

	await lessonDropdown(page).click();
	await expect(page.getByRole('option')).toHaveCount(20);
	await page.keyboard.press('Escape');
	// the twenty's last, the backend's list failed: back to lesson 1 (4a)
	await expect(
		page.getByRole('link', { name: en.TYPING.NEW_TEXT })
	).toHaveAttribute('href', lessonAddress('1'));

	await page.goto(lessonAddress(TEST_DRILLS[0]._id));
	await expect(page.getByRole('main')).toContainText(
		en.TYPING.DRILL_LOAD_ERROR
	);
	await expect(
		page.getByRole('button', { name: en.COMMON.RETRY })
	).toBeVisible();
});

test("the lessons' file failing says so, and Try Again loads it", async ({
	page,
}) => {
	let refused = 0;
	await page.route(
		(url) => LESSONS_FILE.test(url.pathname),
		(route) => {
			if (refused === 0) {
				refused += 1;
				return route.abort();
			}
			return route.continue();
		}
	);
	await page.goto(lessonAddress('1'));
	await expect(page.getByRole('main')).toContainText(
		en.TYPING.DRILL_LOAD_ERROR
	);

	await page.getByRole('button', { name: en.COMMON.RETRY }).click();

	await expect.poll(() => drawnText(page)).not.toBe('');
	await expect(lessonDropdown(page)).toHaveText(/^1\. /);
});

test("a language switch keeps the lesson and its run, its title in French (a lesson's keys are the same)", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(lessonAddress('7'));
	await expect.poll(() => drawnText(page)).not.toBe('');
	const english = await lessonDropdown(page).textContent();
	await page.keyboard.type('xx');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page).toHaveURL(/\/fr\/\?kind=drill&id=7$/);
	await expect(lessonDropdown(page, fr.TYPING.LESSON)).toHaveText(/^7\. /);
	expect(await lessonDropdown(page, fr.TYPING.LESSON).textContent()).not.toBe(
		english
	);
	// the run goes on: what was typed is still typed
	await expect(page.locator('main [data-index="1"]')).not.toHaveClass(
		/text-typing-pending/
	);
});

/**
 * A count of chunks as the test's dropdown names it.
 *
 * @param count - The chunks.
 * @returns E.g. `'25 chunks'`.
 */
const chunksName = (count: number) =>
	en.TYPING.CHUNKS_RANDOM_other.replace('{{count}}', String(count));

/**
 * The seed in the page's address.
 *
 * @param page - The typing page.
 * @returns The seed.
 */
const seedOf = (page: Page) => new URL(page.url()).searchParams.get('seed');

test('a random test of 25 chunks: its seed written in, Restart the same test, New Text a new one, another lesson the same length, Next a new test (owner, 12.5f: 1a, 2a, 3a)', async ({
	page,
}) => {
	await page.goto(lessonAddress('7'));
	await expect.poll(() => drawnText(page)).not.toBe('');

	// in the text's line, at the top of the page (1a)
	const testChoice = page
		.getByRole('main')
		.getByRole('combobox', { name: en.TYPING.CHUNKS });
	await expect(testChoice).toHaveText(en.TYPING.CHUNKS_AS_WRITTEN);
	await testChoice.click();
	await page.getByRole('option', { name: chunksName(25) }).click();

	await expect(page).toHaveURL(/\?kind=drill&id=7&chunks=25&seed=\d+$/);
	await expect
		.poll(async () => (await drawnText(page)).split(' '))
		.toHaveLength(25);
	const test = await drawnText(page);
	// one line of chunks: no line's end to type; counted as chunks (12.5f)
	expect(test).not.toContain('↵');
	await expect(
		page.getByText(
			en.TYPING.CHUNK_COUNT_other.replace('{{count, number}}', '25')
		)
	).toBeVisible();

	// Restart: the same test from its start
	await page.keyboard.type('xx');
	await page.getByRole('button', { name: en.TYPING.RESTART }).click();
	expect(await drawnText(page)).toBe(test);
	await expect(page.locator('main [data-index="0"]')).toHaveClass(
		/text-typing-pending/
	);

	// New Text: a new seed, a new test
	const firstSeed = seedOf(page);
	await page.getByRole('link', { name: en.TYPING.NEW_TEXT }).click();
	await expect.poll(() => seedOf(page)).not.toBe(firstSeed);
	await expect(page).toHaveURL(/\?kind=drill&id=7&chunks=25&seed=\d+$/);
	await expect.poll(() => drawnText(page)).not.toBe(test);

	// another lesson: its test, the same length (3a)
	await lessonDropdown(page).click();
	await page.getByRole('option', { name: /^8\. / }).click();
	await expect(page).toHaveURL(/\?kind=drill&id=8&chunks=25&seed=\d+$/);
	await expect(testChoice).toHaveText(chunksName(25));

	// Next after the finish: a new test of the same lesson (2a)
	const eighthSeed = seedOf(page);
	const eighth = await drawnText(page);
	await page.keyboard.type('x'.repeat(eighth.length));
	await clickNext(page);
	await expect(page).toHaveURL(/\?kind=drill&id=8&chunks=25&seed=\d+$/);
	expect(seedOf(page)).not.toBe(eighthSeed);
});

/**
 * A timed test's length as the dropdown names it (12.5g).
 *
 * @param count - The seconds.
 * @returns E.g. `'15 seconds'`.
 */
const secondsName = (count: number) =>
	en.TYPING.CHUNKS_SECONDS_other.replace('{{count}}', String(count));

test('a timed test of 15 seconds: the whole time until the first key, then counting down, the text growing, the run ending by itself, Restart its start (owner, 12.5g: 1a, 2a)', async ({
	page,
}) => {
	// a real 15 seconds: the keys' times and the page's clock are one clock,
	// which Playwright's fake clock would split
	test.setTimeout(60_000);
	await page.goto(lessonAddress('7'));
	await expect.poll(() => drawnText(page)).not.toBe('');

	await page
		.getByRole('main')
		.getByRole('combobox', { name: en.TYPING.CHUNKS })
		.click();
	await page.getByRole('option', { name: secondsName(15) }).click();

	await expect(page).toHaveURL(/\?kind=drill&id=7&time=15&seed=\d+$/);
	// under the text, where the length is for other texts (1a), the whole
	// time until the first key (2a)
	const countdown = page.getByText(en.TYPING.TIME_LEFT).locator('..');
	await expect(countdown).toHaveText(`${en.TYPING.TIME_LEFT} 0:15`);
	const start = await drawnText(page);
	await page.waitForTimeout(1500);
	await expect(countdown).toHaveText(`${en.TYPING.TIME_LEFT} 0:15`);

	// typed past the half of its text: it grows, and never runs out
	await page.keyboard.type('x'.repeat(850));
	await expect
		.poll(async () => (await drawnText(page)).length)
		.toBeGreaterThan(start.length);
	await expect(countdown).not.toHaveText(/0:15$/);

	// time's up: the run ends with no key after it
	await expect(
		page.getByRole('region', { name: en.TYPING.RESULTS })
	).toBeVisible({ timeout: 20_000 });

	// Restart: the same test from its start, not the text it grew to
	await page.getByRole('button', { name: en.TYPING.RESTART }).click();
	await expect.poll(() => drawnText(page)).toBe(start);
	await expect(countdown).toHaveText(`${en.TYPING.TIME_LEFT} 0:15`);
});

test('the last test chosen opens Drills the next time, after a reload (owner, 12.5h: 1a, 2a)', async ({
	page,
}) => {
	await page.goto(lessonAddress('7'));
	await expect.poll(() => drawnText(page)).not.toBe('');
	const choice = page
		.getByRole('main')
		.getByRole('combobox', { name: en.TYPING.CHUNKS });
	await choice.click();
	await page.getByRole('option', { name: secondsName(30) }).click();
	await expect(page).toHaveURL(/\?kind=drill&id=7&time=30&seed=\d+$/);

	// another visit, on another kind: Drills opens lesson 1 with that test
	await page.goto('/?kind=practice&id=1');
	await expect(page.getByRole('textbox')).toBeAttached();
	await page.getByRole('combobox', { name: en.TYPING.KIND }).click();
	await page.getByRole('option', { name: en.TYPING.KIND_DRILL }).click();

	await expect(page).toHaveURL(/\?kind=drill&id=1&time=30&seed=\d+$/);
	await expect(choice).toHaveText(secondsName(30));
});
