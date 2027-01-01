import { expect, type Locator, test, type Page } from '@playwright/test';

import { APP_SETTING, UI_LANGUAGE } from '../src/constants/keys';
import { PARENT_SITE, SITE_NAME } from '../src/constants/site';
import en from '../src/i18n/en/common.json' with { type: 'json' };
import fr from '../src/i18n/fr/common.json' with { type: 'json' };
import {
	stubAnonymousVisitor,
	stubArticle,
	stubArticleList,
	stubDrillLessons,
	stubResendVerification,
	stubSignedInVisitor,
	TEST_ARTICLE,
} from './support/stubApi';
import { homeAddress, openAdvanced } from './support/home';

// index.html starts as <html lang="en">. A page with an address per
// language (the home page: `/` in English, `/fr/` in French) takes its
// language from the address; every other page shows the visitor's: the one
// they picked, else the browser's (plan 4.6, CK). The first tests prove that
// main.tsx loads i18n and that i18n catches the language it picks at
// startup, and that a language the app doesn't support never reaches the
// page. The next pick a language in the app, from the header and from the
// menu. The last check that French labels fit their buttons, and the
// menu's links fit, on the narrowest screen.

test.beforeEach(async ({ page }) => {
	await stubAnonymousVisitor(page);
});

/**
 * Checks the home page is in French: the page's language, which screen
 * readers pronounce it by, then the header, the page and the tab's title.
 *
 * @param page - The test's page, on the home page.
 */
async function expectFrenchHomePage(page: Page) {
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	// the account link's name: the menu button's ("Menu") is the same in both
	await expect(
		page.getByRole('banner').getByRole('link', { name: fr.AUTH.LOGIN })
	).toBeVisible();
	await expect(
		page.getByRole('heading', { level: 1, name: fr.SEO.HOME.TITLE })
	).toBeVisible();
	await expect(page).toHaveTitle(`${fr.SEO.HOME.TITLE} | ${SITE_NAME}`);
}

/**
 * Marks the page's window, so a later check can tell whether it was
 * reloaded: a reload starts a new window without the mark.
 *
 * @param page - The test's page.
 * @returns Whether the window is still the one marked.
 */
async function markWindow(page: Page): Promise<() => Promise<boolean>> {
	await page.evaluate(() => {
		(window as unknown as { marked: boolean }).marked = true;
	});
	return () =>
		page.evaluate(
			() => (window as unknown as { marked?: boolean }).marked === true
		);
}

test.describe('with a French (Canada) browser', () => {
	test.use({ locale: 'fr-CA' });

	test('a page with one address is in French', async ({ page }) => {
		await page.goto('/login');

		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	});

	test('the home page stays at its English address, in English', async ({
		page,
	}) => {
		await page.goto('/');

		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
		// never sent to the French address by the browser's language
		expect(new URL(page.url()).pathname).toBe('/');
	});
});

// A visitor whose language isn't the page's is offered theirs in one line,
// never redirected (owner, plan 4.6 CK (a)). Their language is the one saved
// last, else the browser's: a page they stay on becomes theirs.
test.describe('the line offering the visitor their language', () => {
	test.use({ locale: 'fr-CA' });

	test('a French browser on the English home page is offered the French one, once', async ({
		page,
	}) => {
		await page.goto('/');
		const offer = page.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE });
		await expect(offer).toBeVisible();
		// still there once the page has written its Practice text's number
		// into the address (plan 11g), and the same text in French
		await expect(page).toHaveURL(/\?kind=practice&id=\d+$/);
		await expect(offer).toHaveAttribute(
			'href',
			/^\/fr\/\?kind=practice&id=\d+$/
		);

		// they stayed in English: it's theirs now, and the next visit has no line
		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await expect(offer).toHaveCount(0);
	});

	test('following it opens the French home page, and / offers it again later', async ({
		page,
	}) => {
		await page.goto('/');

		await page.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE }).click();

		await expectFrenchHomePage(page);
		expect(new URL(page.url()).pathname).toBe('/fr/');
		await expect(
			page.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toHaveCount(0);

		await page.goto('/');
		await expect(
			page.getByRole('link', { name: fr.COMMON.ALSO_IN_LANGUAGE })
		).toBeVisible();
	});
});

test('an English browser on the French home page is offered the English one', async ({
	page,
}) => {
	await page.goto('/fr/');

	await expect(
		page.getByRole('link', { name: en.COMMON.ALSO_IN_LANGUAGE })
	).toHaveAttribute('href', /^\/\?kind=practice&id=\d+$/);
});

test.describe('with a browser language the app does not support', () => {
	test.use({ locale: 'de-DE' });

	test('a page with one address falls back to English', async ({ page }) => {
		await page.goto('/login');

		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	});
});

test('the French address opens the home page in French, whatever was saved', async ({
	page,
}) => {
	// an English browser, with English saved
	await page.addInitScript(
		(key) => localStorage.setItem(key, 'en'),
		UI_LANGUAGE
	);

	await page.goto('/fr/');

	await expectFrenchHomePage(page);
});

test('a language picked in one tab reaches the other tabs, except an address that has its own', async ({
	context,
	page,
}) => {
	const loginTab = await context.newPage();
	const homeTab = await context.newPage();
	await stubAnonymousVisitor(loginTab);
	await stubAnonymousVisitor(homeTab);
	await page.goto('/login');
	await loginTab.goto('/login');
	await homeTab.goto('/');
	await expect(loginTab.locator('html')).toHaveAttribute('lang', 'en');

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	// the browser tells the other tabs that the saved language changed
	await expect(loginTab.locator('html')).toHaveAttribute('lang', 'fr');
	// told at the same moment, the English address keeps its language
	await expect(homeTab.locator('html')).toHaveAttribute('lang', 'en');
});

test("a language picked in the header moves the home page to that language's address, in place", async ({
	page,
}) => {
	await page.goto('/');
	const isSameWindow = await markWindow(page);
	const historyLength = await page.evaluate(() => history.length);

	await page.getByRole('button', { name: 'Language' }).click();
	await page.getByRole('menuitemradio', { name: /Français/ }).click();

	await expectFrenchHomePage(page);
	expect(new URL(page.url()).pathname).toBe('/fr/');
	// in place: no reload, and no new history entry
	expect(await isSameWindow()).toBe(true);
	expect(await page.evaluate(() => history.length)).toBe(historyLength);

	// the address keeps the page in French when it's reloaded, and the choice
	// is saved for the pages with one address
	await page.reload();
	await expectFrenchHomePage(page);
	await page.goto('/login');
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

test('links on the French home page stay in French', async ({ page }) => {
	await page.goto('/fr/');
	await expectFrenchHomePage(page);

	// the wordmark, then the menu's link: the same page, same language
	await page.getByRole('link', { name: SITE_NAME }).click();
	await expectFrenchHomePage(page);
	expect(new URL(page.url()).pathname).toBe('/fr/');
	await page
		.getByRole('banner')
		.getByRole('button', { name: fr.NAVIGATION.MENU })
		.click();
	await page
		.getByRole('dialog')
		.getByRole('navigation')
		.getByRole('link', { name: fr.NAVIGATION.TYPE })
		.click();
	await expectFrenchHomePage(page);
	expect(new URL(page.url()).pathname).toBe('/fr/');
});

test("the menu's language row translates the page, menu included", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await page.goto('/');
	await page.getByRole('button', { name: en.NAVIGATION.MENU }).click();
	const menu = page.getByRole('dialog');

	// the languages beside "Language", as the styles beside "Style" (12.8)
	await menu
		.getByRole('group', { name: en.COMMON.LANGUAGE })
		.getByRole('button', { name: 'Français' })
		.click();

	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(page).toHaveURL(homeAddress('fr'));
	// the menu stays open, now in French: the same page, at its French address
	await expect(
		menu.getByRole('link', { name: fr.NAVIGATION.TYPE })
	).toBeVisible();
	await expect(
		menu.getByRole('group', { name: fr.COMMON.LANGUAGE })
	).toBeVisible();
});

/** The narrowest screen a page must work on (WCAG 1.4.10, reflow). */
const NARROWEST = 320;

// Buttons never wrap their label, and Classic sets it in capitals with wide
// letter spacing: French, longer than English, is the tightest case (BZ:
// "Renvoyer le courriel de vérification" was cut off at both ends). Each page
// is measured as it opens, and again in a state that shows a longer label.
for (const [path, signedIn, state] of [
	['/login', false, 'open'],
	['/register', false, 'open'],
	['/reset-password', false, 'open'],
	['/reset-password/token123', false, 'open'],
	// not verified yet: the page shows the resend button
	['/account', true, 'open'],
	// the same button counting down, in words ("Renvoyer dans 30 secondes":
	// CD), the longest label it shows
	['/account', true, 'countingDown'],
	// the new password on its way ("Réinitialisation en cours...": CF), the
	// longest busy label
	['/reset-password/token123', false, 'busy'],
	// the typing page's Restart (plan 9.3h)
	['/fr/', false, 'open'],
	// Browse's Type This links and its pages (plan 11f)
	['/fr/browse/', false, 'open'],
] as const) {
	const when = {
		open: ' (BZ)',
		countingDown: ', counting down (CD)',
		busy: ', busy (CF)',
	}[state];
	test(`French button labels fit at ${NARROWEST} px in Classic: ${path}${when}`, async ({
		page,
	}) => {
		if (signedIn) await stubSignedInVisitor(page, false);
		if (path === '/fr/browse/') await stubArticleList(page);
		if (state === 'countingDown') await stubResendVerification(page);
		// never answered, so the button stays busy
		if (state === 'busy') {
			await page.route('**/auth/user/reset-password', () => {});
		}
		await page.addInitScript(
			([languageKey, settingKey]) => {
				localStorage.setItem(languageKey, 'fr');
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
				);
			},
			[UI_LANGUAGE, APP_SETTING]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		if (path === '/fr/browse/') {
			await expect(
				page.getByRole('link', { name: fr.COMMON.NEXT })
			).toBeVisible();
		}
		// measured in the page's own fonts: the fallbacks have other widths
		await page.evaluate(() => document.fonts.ready);
		if (state === 'countingDown') {
			await page.getByRole('button', { name: fr.AUTH.VERIFY_RESEND }).click();
			await expect(
				page.getByRole('button', {
					name: fr.AUTH.VERIFY_RESEND_IN_other.split('{{')[0],
				})
			).toBeVisible();
		}
		if (state === 'busy') {
			await page
				.getByLabel(fr.AUTH.NEW_PASSWORD, { exact: true })
				.fill('Abcdefg1');
			await page.getByLabel(fr.AUTH.CONFIRM_NEW_PASSWORD).fill('Abcdefg1');
			await page.getByRole('button', { name: fr.AUTH.RESET_PASSWORD }).click();
			await expect(
				page.getByRole('button', { name: fr.AUTH.RESETTING_PASSWORD })
			).toBeVisible();
		}

		// each button or link, in the page or the header (the typing page's
		// choices are in its bar since 0.7.1), whose text runs past its own
		// box. Text hidden from the eye on purpose (`sr-only`, as New Text's
		// name on a phone was, plan 11g-3a) is clipped by design, not cut
		// off, so only drawn text counts
		const cutOff = await page.evaluate(() =>
			[
				...document.querySelectorAll(
					'header button, header a, main button, main a'
				),
			].flatMap((control) => {
				const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
				const drawn: DOMRect[] = [];
				for (let node = walker.nextNode(); node; node = walker.nextNode()) {
					if (getComputedStyle(node.parentElement!).clipPath !== 'none') {
						continue;
					}
					const text = document.createRange();
					text.selectNodeContents(node);
					const rect = text.getBoundingClientRect();
					if (rect.width > 0) drawn.push(rect);
				}
				if (drawn.length === 0) return [];
				const left = Math.min(...drawn.map((rect) => rect.left));
				const right = Math.max(...drawn.map((rect) => rect.right));
				const box = control.getBoundingClientRect();
				return left < box.left - 1 || right > box.right + 1
					? [
							`"${control.textContent}": ${Math.round(right - left)} px in ${Math.round(box.width)}`,
						]
					: [];
			})
		);

		expect(cutOff).toEqual([]);
	});
}

// The menu's links never scroll sideways (owner, L1, the section bar's
// rule until 0.7.1, when its links moved into the menu): French in Classic
// is the widest case. Signed in, the list is at its longest (Stats joins
// it, plan 7.2e).
test(`the menu's links fit at ${NARROWEST} px in French Classic`, async ({
	page,
}) => {
	await stubSignedInVisitor(page);
	await page.addInitScript((settingKey) => {
		localStorage.setItem(
			settingKey,
			JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
		);
	}, APP_SETTING);
	await page.setViewportSize({ width: NARROWEST, height: 760 });
	await page.goto('/fr/');
	await page
		.getByRole('banner')
		.getByRole('button', { name: fr.NAVIGATION.MENU })
		.click();
	const menu = page.getByRole('dialog');
	const sections = menu.getByRole('navigation');
	// its last link: once it shows, the menu holds every section
	await expect(
		sections.getByRole('link', { name: fr.NAVIGATION.STATS })
	).toBeVisible();
	// measured once the menu has stopped sliding in: on the way, WebKit can
	// read the list's box up to half a pixel ahead of its links (1 run in 8
	// failed, before 12.5b). The slide starts as base-ui removes its
	// starting style, on the frame after the menu appears, with nothing
	// moving before it; then wait for everything in it to stop
	await expect(menu).not.toHaveAttribute('data-starting-style');
	await expect
		.poll(() =>
			menu.evaluate((panel) => panel.getAnimations({ subtree: true }).length)
		)
		.toBe(0);
	// measured in the page's own fonts: the fallbacks have other widths
	await page.evaluate(() => document.fonts.ready);

	// each section link drawn past either side of the list
	const outside = await sections.evaluate((nav) => {
		const bar = nav.getBoundingClientRect();
		return [...nav.querySelectorAll('a')].flatMap((link) => {
			const box = link.getBoundingClientRect();
			return box.left < bar.left || box.right > bar.right
				? [
						`"${link.textContent}": ${Math.round(box.left)} to ${Math.round(box.right)} px, in ${Math.round(bar.left)} to ${Math.round(bar.right)}`,
					]
				: [];
		});
	});

	expect(outside).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth)
	).toBeLessThanOrEqual(NARROWEST);
});

// A finished run's Restart and Next (plan 11e) side by side, or one under
// the other where they don't fit, never cut off or past the screen.
test(`Restart with New Text, then with Next, fit at ${NARROWEST} px in French Classic (owner, 0.7.1)`, async ({
	page,
}) => {
	await page.addInitScript(
		([languageKey, settingKey]) => {
			localStorage.setItem(languageKey, 'fr');
			localStorage.setItem(
				settingKey,
				JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
			);
		},
		[UI_LANGUAGE, APP_SETTING]
	);
	await page.setViewportSize({ width: NARROWEST, height: 760 });
	await page.goto('/fr/');
	await page.evaluate(() => document.fonts.ready);
	await expect(page.getByRole('textbox')).toBeAttached();

	/**
	 * Whether a control's label fits inside it, and it inside the screen.
	 *
	 * @param control - The button or link.
	 * @returns The two, e.g. `{ label: true, screen: true }`.
	 */
	const fit = (control: Locator) =>
		control.evaluate((element) => {
			const text = document.createRange();
			text.selectNodeContents(element);
			const drawn = text.getBoundingClientRect();
			const box = element.getBoundingClientRect();
			return {
				label: drawn.left >= box.left - 1 && drawn.right <= box.right + 1,
				screen: box.left >= 0 && box.right <= window.innerWidth,
			};
		});
	const restart = page.getByRole('button', { name: fr.TYPING.RESTART });
	const newText = page.getByRole('link', { name: fr.TYPING.NEW_TEXT });
	const next = page.getByRole('link', { name: fr.TYPING.NEXT });

	// before the run: Restart and New Text
	for (const control of [restart, newText]) {
		expect(await fit(control)).toEqual({ label: true, screen: true });
	}

	// lenient (the default): any key moves the caret on, so one key per
	// character drawn finishes the Practice text
	const characters = await page.locator('main [data-index]').count();
	await page.keyboard.type('x'.repeat(characters));
	await expect(next).toBeVisible();
	await expect(newText).toBeHidden();

	// after the finish: Restart and Next
	for (const control of [restart, next]) {
		expect(await fit(control)).toEqual({ label: true, screen: true });
	}
});

// The typing settings' dialog (plan 10a) at its narrowest, in French
// Classic's spaced capitals: its title clears the close button (it ran
// under it, measured), and no key's name breaks inside its box.
test(`the search open on a phone takes the row, its ✕ inside the field, at ${NARROWEST} px in French Classic (plan 11g-3b: 2a; 0.7.1)`, async ({
	page,
}) => {
	await page.addInitScript(
		([languageKey, settingKey]) => {
			localStorage.setItem(languageKey, 'fr');
			localStorage.setItem(
				settingKey,
				JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
			);
		},
		[UI_LANGUAGE, APP_SETTING]
	);
	await page.setViewportSize({ width: NARROWEST, height: 760 });
	await page.goto('/fr/?kind=practice&q=zzzz');
	await page.evaluate(() => document.fonts.ready);

	const field = page.getByRole('searchbox', {
		name: fr.TYPING.SEARCH_PRACTICE,
	});
	const clear = page.getByRole('button', { name: fr.TYPING.SEARCH_CLEAR });
	const [box, clearBox] = await Promise.all([
		field.boundingBox(),
		clear.boundingBox(),
	]);
	// the field across the row, inside the page's gutters, ✕ inside it on
	// its line (owner, 0.7.1: the icons inside the field)
	expect(box!.x).toBeGreaterThanOrEqual(16);
	expect(box!.x + box!.width).toBeLessThanOrEqual(NARROWEST - 16 + 0.5);
	expect(clearBox!.x).toBeGreaterThan(box!.x);
	expect(clearBox!.x + clearBox!.width).toBeLessThanOrEqual(
		box!.x + box!.width + 0.5
	);
	expect(
		Math.abs(clearBox!.y + clearBox!.height / 2 - (box!.y + box!.height / 2))
	).toBeLessThan(1);
	// the field keeps room for what's typed, past its icons (its hint: the
	// test below)
	// from the drawn box: a search field's clientWidth leaves its padding
	// out already in Chromium and Firefox (216 of 288 px here, measured)
	const room = await field.evaluate((input) => {
		const style = getComputedStyle(input);
		return (
			input.getBoundingClientRect().width -
			parseFloat(style.paddingLeft) -
			parseFloat(style.paddingRight) -
			parseFloat(style.borderLeftWidth) -
			parseFloat(style.borderRightWidth)
		);
	});
	expect(room).toBeGreaterThan(150);
});

for (const visualStyle of ['classic', 'modern'] as const) {
	test(`each search hint fits its field open on a phone at ${NARROWEST} px in French (${visualStyle}; plan 11g-3b)`, async ({
		page,
	}) => {
		await page.addInitScript(
			([languageKey, settingKey, style]) => {
				localStorage.setItem(languageKey, 'fr');
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: style })
				);
			},
			[UI_LANGUAGE, APP_SETTING, visualStyle]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });
		await stubArticle(page);
		for (const [kind, hint] of [
			['practice', fr.TYPING.SEARCH_PRACTICE],
			['article', fr.TYPING.SEARCH_ARTICLE],
		] as const) {
			await page.goto(
				kind === 'practice'
					? '/fr/?kind=practice&id=1'
					: `/fr/?kind=article&id=${TEST_ARTICLE.id}`
			);
			await page.evaluate(() => document.fonts.ready);
			await page
				.getByRole('button', { name: fr.TYPING.SEARCH, expanded: false })
				.click();
			const field = page.getByRole('searchbox', { name: hint });
			await expect(field).toBeFocused();

			// a browser cuts a focused field's hint at its edge, with no "…":
			// the hint must fit, measured in the field's own font
			const { room, width } = await field.evaluate((input) => {
				const style = getComputedStyle(input);
				const probe = document.createElement('span');
				probe.style.font = style.font;
				probe.style.letterSpacing = style.letterSpacing;
				probe.style.whiteSpace = 'pre';
				probe.style.position = 'absolute';
				probe.textContent = (input as HTMLInputElement).placeholder;
				document.body.append(probe);
				const drawn = probe.getBoundingClientRect().width;
				probe.remove();
				// from the drawn box: a search field's clientWidth leaves its
				// padding out already in Chromium and Firefox (found in 0.7.1)
				return {
					room:
						input.getBoundingClientRect().width -
						parseFloat(style.paddingLeft) -
						parseFloat(style.paddingRight) -
						parseFloat(style.borderLeftWidth) -
						parseFloat(style.borderRightWidth),
					width: drawn,
				};
			});
			expect(width, hint).toBeLessThanOrEqual(room);
		}
	});
}

for (const kind of ['practice', 'article', 'quote', 'prose', 'poem'] as const) {
	test(`the row above the text keeps to one line at ${NARROWEST} px in French Classic: ${kind} (plan 11g-3a; owner, 11g-3: 2b)`, async ({
		page,
	}) => {
		// the text held: the line under the row says what the kind is while
		// it loads (its credit takes that place once it comes, 0.7.1)
		await page.route(
			(url) =>
				url.pathname.startsWith('/api/articles/') ||
				url.pathname.startsWith('/api/typing/'),
			() => {}
		);
		await page.addInitScript(
			([languageKey, settingKey]) => {
				localStorage.setItem(languageKey, 'fr');
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
				);
			},
			[UI_LANGUAGE, APP_SETTING]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });
		await page.goto(
			kind === 'practice'
				? '/fr/?kind=practice&id=1'
				: kind === 'article'
					? `/fr/?kind=article&id=${TEST_ARTICLE.id}`
					: `/fr/?kind=${kind}`
		);
		await expect(
			page.getByRole('combobox', { name: fr.TYPING.KIND })
		).toBeVisible();
		await page.evaluate(() => document.fonts.ready);

		const row = [
			page.getByRole('combobox', { name: fr.TYPING.KIND }),
			// the search's way in on a phone (11g-3b)
			page.getByRole('button', { name: fr.TYPING.SEARCH }),
			page.getByRole('button', { name: fr.TYPING.SETTINGS }),
		];
		const boxes = await Promise.all(
			row.map((control) => control.boundingBox())
		);
		// one line: each control's middle at the same height
		const middles = boxes.map((box) => box!.y + box!.height / 2);
		expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(1);
		// inside the page's 16 px gutters, none over another
		expect(boxes[0]!.x).toBeGreaterThanOrEqual(16);
		expect(boxes[2]!.x + boxes[2]!.width).toBeLessThanOrEqual(
			NARROWEST - 16 + 0.5
		);
		expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x);

		// what the kind is, on one line too
		const description = page.getByText(
			{
				practice: fr.TYPING.KIND_PRACTICE_HINT,
				article: fr.TYPING.KIND_ARTICLE_HINT,
				quote: fr.TYPING.KIND_QUOTE_HINT,
				prose: fr.TYPING.KIND_PROSE_HINT,
				poem: fr.TYPING.KIND_POEM_HINT,
			}[kind].replace('{{parentSite}}', PARENT_SITE.name)
		);
		const height = (await description.boundingBox())!.height;
		const lineHeight = await description.evaluate((p) =>
			parseFloat(getComputedStyle(p).lineHeight)
		);
		expect(height).toBeLessThanOrEqual(lineHeight + 1);
		// whole for Practice, News, Prose and Poems; the quotes' (the owner's
		// longer wording, 12.5b) cut with "…", the whole in the dropdown's list
		const cut = await description.evaluate(
			(p) => p.scrollWidth > p.clientWidth
		);
		expect(cut).toBe(kind === 'quote');
	});
}

// Drills' row (plan 12.5e; owner, 1a): the lesson's dropdown in the
// search's place, between the kind and the gear, the row on one line; a
// lesson's title cut with "…" where the phone hasn't the room, whole where
// it has (measured as the credit is: the text against its box).
for (const visualStyle of ['classic', 'modern'] as const) {
	test(`Drills' row keeps to one line at ${NARROWEST} px in French, a long lesson title cut to fit, the test's choice whole in the text's line (${visualStyle}; plan 12.5e, 12.5f, 12.5g)`, async ({
		page,
	}) => {
		await stubDrillLessons(page);
		await page.addInitScript(
			([languageKey, settingKey, style]) => {
				localStorage.setItem(languageKey, 'fr');
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: style })
				);
			},
			[UI_LANGUAGE, APP_SETTING, visualStyle]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });
		const lesson = page.getByRole('combobox', { name: fr.TYPING.LESSON });

		for (const [id, cut] of [
			['15', true],
			['7', false],
		] as const) {
			await page.goto(`/fr/?kind=drill&id=${id}`);
			await expect(lesson).toHaveText(new RegExp(`^${id}\\. `));
			await page.evaluate(() => document.fonts.ready);

			const row = [
				page.getByRole('combobox', { name: fr.TYPING.KIND }),
				lesson,
				page.getByRole('button', { name: fr.TYPING.SETTINGS }),
			];
			const boxes = await Promise.all(
				row.map((control) => control.boundingBox())
			);
			// one line: each control's middle at the same height
			const middles = boxes.map((box) => box!.y + box!.height / 2);
			expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(1);
			// inside the page's 16 px gutters, none over another
			expect(boxes[0]!.x).toBeGreaterThanOrEqual(16);
			expect(boxes[2]!.x + boxes[2]!.width).toBeLessThanOrEqual(
				NARROWEST - 16 + 0.5
			);
			expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x);
			expect(boxes[1]!.x + boxes[1]!.width).toBeLessThanOrEqual(boxes[2]!.x);

			// the title's text against its box: "…" drawn where it's wider
			const drawnCut = await lesson
				.locator('[data-slot="select-value"]')
				.evaluate((value) => {
					const text = document.createRange();
					text.selectNodeContents(value);
					return (
						text.getBoundingClientRect().width >
						value.getBoundingClientRect().width + 0.01
					);
				});
			expect(drawnCut, `lesson ${id}`).toBe(cut);
		}

		// what Drills is, on one line, cut with "…" here as the quotes' is
		// (the whole in the kind's list and for screen readers)
		const description = page.getByText(fr.TYPING.KIND_DRILL_HINT);
		const height = (await description.boundingBox())!.height;
		const lineHeight = await description.evaluate((p) =>
			parseFloat(getComputedStyle(p).lineHeight)
		);
		expect(height).toBeLessThanOrEqual(lineHeight + 1);
		expect(
			await description.evaluate((p) => p.scrollWidth > p.clientWidth)
		).toBe(true);

		// the test's dropdown before it, on the same line (12.5f; owner, 1a):
		// its longest choices whole, chunks and seconds (12.5g), inside the
		// gutters
		for (const [query, choice] of [
			['chunks=100', fr.TYPING.CHUNKS_RANDOM_other.replace('{{count}}', '100')],
			['time=120', fr.TYPING.CHUNKS_SECONDS_other.replace('{{count}}', '120')],
		] as const) {
			await page.goto(`/fr/?kind=drill&id=15&${query}&seed=1`);
			const testChoice = page.getByRole('combobox', {
				name: fr.TYPING.CHUNKS,
			});
			await expect(testChoice).toHaveText(choice);
			await page.evaluate(() => document.fonts.ready);
			const [choiceBox, lineBox] = await Promise.all([
				testChoice.boundingBox(),
				description.boundingBox(),
			]);
			expect(choiceBox!.x).toBeGreaterThanOrEqual(16);
			expect(choiceBox!.x + choiceBox!.width).toBeLessThanOrEqual(lineBox!.x);
			expect(lineBox!.x + lineBox!.width).toBeLessThanOrEqual(
				NARROWEST - 16 + 0.5
			);
			expect(
				Math.abs(
					choiceBox!.y +
						choiceBox!.height / 2 -
						(lineBox!.y + lineBox!.height / 2)
				)
			).toBeLessThan(1);
			const choiceCut = await testChoice
				.locator('[data-slot="select-value"]')
				.evaluate((value) => {
					const text = document.createRange();
					text.selectNodeContents(value);
					return (
						text.getBoundingClientRect().width >
						value.getBoundingClientRect().width + 0.01
					);
				});
			expect(choiceCut, choice).toBe(false);
			expect(
				await description.evaluate((p) => p.scrollWidth > p.clientWidth)
			).toBe(true);
		}
	});
}

// The length of quotes and passages (plan 12.5d): four options, too wide
// for one line in French at 320 px (11 px in Classic, 33 in Modern,
// measured), so they wrap two by two there (owner, 12.5d); in English they
// keep to one line.
for (const visualStyle of ['classic', 'modern'] as const) {
	test(`the lengths wrap two by two at ${NARROWEST} px in French, one line in English (${visualStyle}; plan 12.5d)`, async ({
		page,
	}) => {
		await page.addInitScript(
			([settingKey, style]) => {
				localStorage.setItem(
					settingKey,
					JSON.stringify({ themeMode: 'light', visualStyle: style })
				);
			},
			[APP_SETTING, visualStyle]
		);
		await page.setViewportSize({ width: NARROWEST, height: 760 });

		for (const [path, words] of [
			['/fr/', fr],
			['/', en],
		] as const) {
			await page.goto(path);
			await page.evaluate(() => document.fonts.ready);
			await page.getByRole('button', { name: words.TYPING.SETTINGS }).click();
			const dialog = page.getByRole('dialog', { name: words.TYPING.SETTINGS });
			// the lengths under Advanced settings (12.10)
			await openAdvanced(page, words);
			await expect(dialog).toBeVisible();

			const { rows, past } = await dialog
				.getByRole('radiogroup', { name: words.TYPING.SETTING_LENGTH })
				.evaluate((group) => {
					const panel = group.closest('[role="dialog"]')!;
					const inner = panel.getBoundingClientRect().right - 24;
					const radios = [...group.querySelectorAll('[role="radio"]')];
					const tops = radios.map((radio) =>
						Math.round(radio.getBoundingClientRect().top)
					);
					return {
						// each option's line, from the first
						rows: tops.map((top) => (tops.indexOf(top) === 0 ? 0 : 1)),
						past: radios
							.filter(
								(radio) => radio.getBoundingClientRect().right > inner + 0.5
							)
							.map((radio) => radio.textContent),
					};
				});

			expect(past, path).toEqual([]);
			expect(rows, path).toEqual(path === '/' ? [0, 0, 0, 0] : [0, 0, 1, 1]);
			await page.keyboard.press('Escape');
			await expect(dialog).toBeHidden();
		}
	});
}

test(`the typing settings fit at ${NARROWEST} px in French Classic`, async ({
	page,
}) => {
	await page.addInitScript((settingKey) => {
		localStorage.setItem(
			settingKey,
			JSON.stringify({ themeMode: 'light', visualStyle: 'classic' })
		);
	}, APP_SETTING);
	await page.setViewportSize({ width: NARROWEST, height: 760 });
	await page.goto('/fr/');
	await page.getByRole('button', { name: fr.TYPING.SETTINGS }).click();
	const dialog = page.getByRole('dialog', { name: fr.TYPING.SETTINGS });
	await expect(dialog).toBeVisible();
	// every row measured: Advanced open, its button too (12.10)
	await openAdvanced(page, fr);
	// measured in the page's own fonts: the fallbacks have other widths
	await page.evaluate(() => document.fonts.ready);

	const layout = await dialog.evaluate((panel) => {
		const title = panel.querySelector('h2')!;
		const close = panel.querySelector('[data-slot="dialog-close"]')!;
		// the title's text as drawn, not its box (a block is full width)
		const text = document.createRange();
		text.selectNodeContents(title);
		const keysBroken = [...panel.querySelectorAll('kbd')]
			.filter((key) => key.getClientRects().length > 1)
			.map((key) => key.textContent);
		// each setting's options inside the panel's padding (plan 10f: the
		// longest row, "Moyenne · Grande · Très grande"), the font's
		// dropdown too (10g)
		const inner = panel.getBoundingClientRect().right - 24;
		const optionsPast = [...panel.querySelectorAll('[role="radio"], select')]
			.filter((option) => option.getBoundingClientRect().right > inner + 0.5)
			.map((option) => option.textContent);
		return {
			titleRight: Math.round(text.getBoundingClientRect().right),
			closeLeft: Math.round(close.getBoundingClientRect().left),
			keysBroken,
			optionsPast,
		};
	});

	expect(layout.titleRight).toBeLessThanOrEqual(layout.closeLeft);
	expect(layout.keysBroken).toEqual([]);
	expect(layout.optionsPast).toEqual([]);
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth)
	).toBeLessThanOrEqual(NARROWEST);
});

// The language switched around a run on the typing page (plan 11h): mid-run
// the run starts again in the new language (owner, 1b); after the finish
// the results stay, and Restart gives the new language (owner, 2a).
test.describe('the language switched around a run', () => {
	test.use({ viewport: { width: 1280, height: 800 } });

	/**
	 * The text drawn on the typing page, every character in order.
	 *
	 * @param page - The typing page.
	 * @returns The text.
	 */
	const drawnText = (page: Page) =>
		page
			.locator('main [data-index]')
			.evaluateAll((chars) => chars.map((char) => char.textContent).join(''));

	/**
	 * Picks French in the header's language menu.
	 *
	 * @param page - The page.
	 */
	async function switchToFrench(page: Page) {
		await page.getByRole('button', { name: 'Language' }).click();
		await page.getByRole('menuitemradio', { name: /Français/ }).click();
		await expect(page).toHaveURL(homeAddress('fr'));
	}

	test('mid-run, the run starts again in the new language (owner, 11h: 1b)', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.getByRole('textbox')).toBeAttached();
		const english = await drawnText(page);
		await page.keyboard.type('xxx');

		await switchToFrench(page);

		await expect.poll(() => drawnText(page)).not.toBe(english);
		await expect(page.locator('main [data-index="0"]')).toHaveClass(
			/text-typing-pending/
		);
	});

	test('after the finish, the results stay; Restart gives the new language (owner, 11h: 2a)', async ({
		page,
	}) => {
		await page.goto('/');
		await expect(page.getByRole('textbox')).toBeAttached();
		const english = await drawnText(page);
		// lenient (the default): any key moves on, one per character drawn
		await page.keyboard.type('x'.repeat(english.length));
		await expect(
			page.getByRole('region', { name: en.TYPING.RESULTS })
		).toBeVisible();

		await switchToFrench(page);

		// the same results, their words now French
		await expect(
			page.getByRole('region', { name: fr.TYPING.RESULTS })
		).toBeVisible();
		await page.getByRole('button', { name: fr.TYPING.RESTART }).click();

		await expect.poll(() => drawnText(page)).not.toBe('');
		expect(await drawnText(page)).not.toBe(english);
	});
});
