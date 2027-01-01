import { test, type Page, type Route } from '@playwright/test';

import { SHARED_SESSION_COOKIE } from '../../src/constants/keys';

/** The user the fake backend signs in. */
export const TEST_USER = { id: 'user-1', email: 'reader@example.com' };

/**
 * An error answer, as the backend sends one: its status, its English text
 * (`error`) and its code, which the app translates.
 */
export interface Refusal {
	status: number;
	error: string;
	code: string;
}

/**
 * Sets the backend's session hint cookie, as the backend does beside the
 * session's own cookies, so the page's startup check asks the server. On the
 * preview's host, `localhost`, which every port shares (as in development).
 * The stubs that sign someone in call it; call it yourself only for a page
 * that answers the check its own way (`page.route` on the refresh).
 *
 * @param page - The test's page.
 */
export async function giveSessionHint(page: Page): Promise<void> {
	await page.context().addCookies([
		{
			name: SHARED_SESSION_COOKIE,
			value: '1',
			domain: 'localhost',
			path: '/',
		},
	]);
}

/**
 * Answers the backend calls every page load can make, as for a visitor with
 * no session, so e2e tests never reach a real server. Without the session
 * hint the page makes no startup check; with it (one that outlived its
 * session), the check gets a 401.
 *
 * Anything else that would leave the app (the backend's other requests)
 * and no stub answers is refused, as on CI, where nothing listens at the
 * test build's API address (`config.ts`'s fallback: the build has no
 * `VITE_API_URL`). Without it a local server there answered (plan 12.7b,
 * found in 12.5j-1: 33 requests in a full run, Browse's News in 11 tests).
 * Added first, so every stub after it wins: Playwright tries the last
 * route added first.
 *
 * @param page - The test's page.
 */
export async function stubAnonymousVisitor(page: Page): Promise<void> {
	const app = new URL(test.info().project.use.baseURL!).origin;
	await page.route(
		(url) => url.origin !== app,
		(route) => route.abort('connectionrefused')
	);
	await page.route('**/auth/user/refresh', (route) =>
		route.fulfill({
			status: 401,
			json: { error: 'No session', code: 'SESSION_INVALID' },
		})
	);
}

/**
 * Makes the visitor one with a valid session: sets the session hint, and the
 * startup check returns `TEST_USER`, so the app signs them in. Page code
 * can't see the session's cookies, so the hint and this answer are all a
 * signed-in visitor is to it; nothing is saved in `localStorage` first, as
 * for someone who signed in on another app that shares the session.
 *
 * Call it after `stubAnonymousVisitor()` (each spec's `beforeEach`): of two
 * answers for the same address, Playwright uses the one added last.
 *
 * @param page - The test's page.
 * @param emailVerified - What the backend says about the email
 *   (`email_verified`). Left out by default, as a backend older than the
 *   flag answers.
 */
export async function stubSignedInVisitor(
	page: Page,
	emailVerified?: boolean
): Promise<void> {
	// the flag only when asked for: by default, as a backend older than it
	const user =
		emailVerified === undefined
			? TEST_USER
			: { ...TEST_USER, email_verified: emailVerified };
	await giveSessionHint(page);
	await page.route('**/auth/user/refresh', (route) =>
		route.fulfill({ status: 200, json: { user } })
	);
}

/**
 * Answers a call that signs someone in: with `TEST_USER` and the session
 * hint, as the backend sets it with the session's cookies, or with the
 * refusal given.
 *
 * @param page - The test's page.
 * @param route - The intercepted request.
 * @param refusal - The error answer to give instead, if any.
 * @param okStatus - The status of a success (201 when an account is made).
 * @returns Playwright's promise for the answer.
 */
async function answerWithUser(
	page: Page,
	route: Route,
	refusal: Refusal | undefined,
	okStatus = 200
): Promise<void> {
	if (!refusal) {
		await giveSessionHint(page);
		return route.fulfill({ status: okStatus, json: { user: TEST_USER } });
	}
	const { status, ...body } = refusal;
	return route.fulfill({ status, json: body });
}

/**
 * Answers the sign-in call. Without an argument the sign-in works and
 * returns `TEST_USER`; pass a refusal to test a failed one:
 * `stubLogin(page, { status: 401, error: 'Invalid email or password.',
 * code: 'INVALID_CREDENTIALS' })`.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 */
export async function stubLogin(page: Page, refusal?: Refusal): Promise<void> {
	await page.route('**/auth/user/login', (route) =>
		answerWithUser(page, route, refusal)
	);
}

/**
 * Answers the register call. Without an argument the account is made and
 * `TEST_USER` is signed in, as the backend does; pass a refusal to test a
 * failed one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns How many register calls the page has made so far, read when
 *   called: a form that should refuse before sending must leave it at 0.
 */
export async function stubRegister(
	page: Page,
	refusal?: Refusal
): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/register', (route) => {
		calls += 1;
		return answerWithUser(page, route, refusal, 201);
	});
	return () => calls;
}

/**
 * Answers the call that emails a signed-in account a new verification link.
 * Without an argument the email "goes out"; pass a refusal to test a failed
 * one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns How many resend calls the page has made so far, read when called.
 */
export async function stubResendVerification(
	page: Page,
	refusal?: Refusal
): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/resend-verification', (route) => {
		calls += 1;
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: { message: 'Verification email sent.' },
			});
		}
		const { status, ...body } = refusal;
		return route.fulfill({ status, json: body });
	});
	return () => calls;
}

/**
 * Answers the call that checks the emailed verification link's token, as the
 * backend does: the first token sent is accepted and then used up, so any
 * later request is refused with `VERIFICATION_TOKEN_INVALID`. Pass a
 * refusal to refuse every request instead.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give every request.
 * @returns The tokens the page has sent so far, read when called.
 */
export async function stubVerifyEmail(
	page: Page,
	refusal?: Refusal
): Promise<() => string[]> {
	const tokens: string[] = [];
	await page.route('**/auth/user/verify-email', (route) => {
		const body: unknown = route.request().postDataJSON();
		const token =
			typeof body === 'object' && body !== null && 'token' in body
				? String(body.token)
				: '';
		tokens.push(token);

		const answer = refusal ?? {
			status: 401,
			error: 'Invalid or expired verification token',
			code: 'VERIFICATION_TOKEN_INVALID',
		};
		if (!refusal && tokens.length === 1) {
			return route.fulfill({
				status: 200,
				json: { message: 'Email verified successfully.' },
			});
		}
		const { status, ...json } = answer;
		return route.fulfill({ status, json });
	});
	return () => tokens;
}

/**
 * Answers the request for a password-reset link. Without an argument it
 * answers as the backend does for any address, with or without an account;
 * pass a refusal to test a failed request.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The bodies the page has sent so far, read when called.
 */
export async function stubForgotPassword(
	page: Page,
	refusal?: Refusal
): Promise<() => unknown[]> {
	const bodies: unknown[] = [];
	await page.route('**/auth/user/forgot-password', (route) => {
		bodies.push(route.request().postDataJSON());
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: {
					message:
						'If an account with that email exists, a reset link has been sent.',
				},
			});
		}
		const { status, ...json } = refusal;
		return route.fulfill({ status, json });
	});
	return () => bodies;
}

/**
 * Answers the call that sets a new password with the reset link's token.
 * Without an argument the password is changed; pass a refusal to test a
 * failed one.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The bodies the page has sent so far, read when called.
 */
export async function stubResetPassword(
	page: Page,
	refusal?: Refusal
): Promise<() => unknown[]> {
	const bodies: unknown[] = [];
	await page.route('**/auth/user/reset-password', (route) => {
		bodies.push(route.request().postDataJSON());
		if (!refusal) {
			return route.fulfill({
				status: 200,
				json: { message: 'Password has been reset successfully.' },
			});
		}
		const { status, ...json } = refusal;
		return route.fulfill({ status, json });
	});
	return () => bodies;
}

/**
 * Answers the sign-out call, as the backend does: it clears the session's
 * cookies, which page code never sees, and the session hint.
 *
 * @param page - The test's page.
 * @returns How many sign-out calls the page has made so far, read when called.
 */
export async function stubLogout(page: Page): Promise<() => number> {
	let calls = 0;
	await page.route('**/auth/user/logout', async (route) => {
		calls += 1;
		await page.context().clearCookies({ name: SHARED_SESSION_COOKIE });
		return route.fulfill({
			status: 200,
			json: { message: 'Logged out successfully' },
		});
	});
	return () => calls;
}

/**
 * Answers the Google code exchange: the last step of a Google sign-in, made
 * by the Google return page. Without an argument it signs `TEST_USER` in.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 */
export async function stubGoogleExchange(
	page: Page,
	refusal?: Refusal
): Promise<void> {
	await page.route('**/auth/user/google/exchange', (route) =>
		answerWithUser(page, route, refusal)
	);
}

/** The article the fake backend serves (plan 11d), in each language. */
export const TEST_ARTICLE = {
	id: '0ca44d28-1e3a-494d-bfbb-23948b6d4e96',
	title: { en: 'Cat Wins Election', fr: 'Un chat gagne l’élection' },
	paragraphs: {
		en: ['The cat won the vote.', 'Nobody else ran.'],
		fr: ['Le chat a gagné le vote.', 'Personne d’autre ne se présentait.'],
	},
} as const;

/**
 * The fake backend's articles (plan 11g-2), `TEST_ARTICLE` first: the
 * random route gives them in this order, none of those left out.
 */
export const TEST_ARTICLES = [
	TEST_ARTICLE,
	{
		id: '7d1e5f3a-2b4c-4d6e-8f90-a1b2c3d4e5f6',
		title: {
			// long enough to wrap on a phone (plan 11g-2: b)
			en: 'Dog Joins Senate and Promises to Fetch Every Bill Before the Vote',
			fr: 'Un chien entre au Sénat et promet de rapporter chaque projet de loi',
		},
		paragraphs: {
			en: ['The dog took a seat.', 'It sat well.'],
			fr: ['Le chien a pris place.', 'Il s’est bien assis.'],
		},
	},
	{
		id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
		title: { en: 'Owl Runs Night Shift', fr: 'Un hibou fait le quart de nuit' },
		paragraphs: {
			en: ['The owl stayed up.', 'Nobody minded.'],
			fr: ['Le hibou a veillé.', 'Personne ne s’en est plaint.'],
		},
	},
] as const;

/** One of the fake backend's articles. */
type TestArticle = (typeof TEST_ARTICLES)[number];

/** The random route's address (plan 11g-2, handoff §20). */
const RANDOM_PATH = '/api/articles/random';

/**
 * An article as the backend sends it, in one language.
 *
 * @param article - One of `TEST_ARTICLES`.
 * @param lang - The language asked for.
 * @returns The answer's body, the by-id route's shape.
 */
function articleBody(article: TestArticle, lang: 'en' | 'fr') {
	return {
		_id: article.id,
		content_type: 'satire',
		title: article.title[lang],
		summary: '',
		date_published: '2026-03-27T10:00:00.000Z',
		main_category: 'politics',
		sub_category: [],
		viewed: 0,
		like_count: 0,
		paragraphs: article.paragraphs[lang],
		url: 'https://example.com/report',
		source: 'Example News',
	};
}

/**
 * The language a request asks for.
 *
 * @param url - The request's address.
 * @returns `fr` when it asks for French, else `en`.
 */
const langOf = (url: URL) =>
	url.searchParams.get('lang') === 'fr' ? 'fr' : 'en';

/**
 * Answers the one-article route (`/api/articles/<id>`) as the backend does:
 * that one of `TEST_ARTICLES` in the language asked for (`lang`), or a
 * refusal. Any other id gets `TEST_ARTICLE`; a test that wants "not found"
 * passes a 404. The random route is `stubRandomArticles`'.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The addresses asked for so far, read when called.
 */
export async function stubArticle(
	page: Page,
	refusal?: Refusal
): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) =>
			url.pathname.startsWith('/api/articles/') && url.pathname !== RANDOM_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			if (refusal) {
				const { status, error, code } = refusal;
				return route.fulfill({ status, json: { error, code } });
			}
			const id = url.pathname.split('/').pop();
			const article =
				TEST_ARTICLES.find((one) => one.id === id) ?? TEST_ARTICLE;
			return route.fulfill({
				status: 200,
				json: articleBody(article, langOf(url)),
			});
		}
	);
	return () => asked;
}

/**
 * Answers the random route (`/api/articles/random`, plan 11g-2) as the
 * backend does: the first `count` of `TEST_ARTICLES` not in `exclude`
 * whose title holds the search `q` if one is sent (11g-3b), in the
 * language asked for, or 404 `NO_MATCH` when none is left; or a refusal.
 * In order, not at random, so a test knows which come.
 *
 * @param page - The test's page.
 * @param refusal - The error answer to give instead.
 * @returns The addresses asked for so far, read when called.
 */
export async function stubRandomArticles(
	page: Page,
	refusal?: Refusal
): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === RANDOM_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			if (refusal) {
				const { status, error, code } = refusal;
				return route.fulfill({ status, json: { error, code } });
			}
			const exclude = (url.searchParams.get('exclude') ?? '').split(',');
			const count = Number(url.searchParams.get('count') ?? 1);
			// a search matches the title, letter case ignored (the backend
			// matches the title and the summary; these have none)
			const q = url.searchParams.get('q')?.toLowerCase();
			const lang = langOf(url);
			const left = TEST_ARTICLES.filter(
				(article) =>
					!exclude.includes(article.id) &&
					(!q || article.title[lang].toLowerCase().includes(q))
			).slice(0, count);
			if (left.length === 0) {
				return route.fulfill({
					status: 404,
					json: { error: 'No matching article', code: 'NO_MATCH' },
				});
			}
			return route.fulfill({
				status: 200,
				json: {
					articles: left.map((article) => articleBody(article, lang)),
				},
			});
		}
	);
	return () => asked;
}

/**
 * The article list the fake backend serves (plan 11f): 23 briefs, 13 in
 * World and 10 in Business, the newest first. The first is `TEST_ARTICLE`.
 */
export const TEST_LIST = Array.from({ length: 23 }, (_, i) => ({
	_id:
		i === 0
			? TEST_ARTICLE.id
			: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
	content_type: 'satire',
	title: i === 0 ? TEST_ARTICLE.title.en : `Story ${i + 1}`,
	summary: `What happened in story ${i + 1}.`,
	date_published: '2026-03-27T12:00:00.000Z',
	main_category: i < 13 ? 'world' : 'business',
	sub_category: [],
	viewed: 0,
	like_count: 0,
}));

/**
 * Answers the article list (`/api/articles`) as the backend does: briefs
 * of `TEST_LIST` in the `category` asked for, `limit` of them from
 * `page`, with the count of all that match.
 *
 * @param page - The test's page.
 * @returns The list's addresses asked for so far, read when called.
 */
export async function stubArticleList(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === '/api/articles',
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const category = url.searchParams.get('category');
			const number = Number(url.searchParams.get('page') ?? 1);
			const limit = Number(url.searchParams.get('limit') ?? 10);
			const matching = TEST_LIST.filter(
				(brief) => !category || brief.main_category === category
			);
			return route.fulfill({
				status: 200,
				json: {
					articles: matching.slice((number - 1) * limit, number * limit),
					count: matching.length,
				},
			});
		}
	);
	return () => asked;
}

/**
 * The quotes the fake backend serves (plan 12.5b), as it sends them:
 * original lines by made-up authors (plan §5.4). The random route gives
 * them in this order, by language; the second English one has a long
 * credit, cut short on a phone.
 */
export const TEST_QUOTES = [
	{
		_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
		text: 'The cat on the third floor keeps its own hours.',
		author: 'Mara Quill',
		work_title: 'Notes from the Third Floor',
		year: 1911,
		lang: 'en',
		tags: ['cats', 'time'],
		length: 'short',
	},
	{
		_id: 'c3d4e5f6-a7b8-4c9d-8e0f-1a2b3c4d5e6f',
		text: 'Every kettle in the building knows the hour.',
		author: 'Theodora Ashworth-Lindqvist',
		work_title: 'A Long and Patient Account of the Third Floor and Its Kettles',
		year: 1904,
		translator: 'Jules Arden',
		lang: 'en',
		tags: ['time'],
		length: 'short',
	},
	{
		_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
		text: 'Le chat du troisième étage garde ses propres heures.',
		author: 'Mara Quill',
		work_title: 'Notes du troisième étage',
		year: 1911,
		lang: 'fr',
		tags: [],
		length: 'short',
	},
] as const;

/**
 * Answers a page of the quotes' list (`/api/typing/quotes`, Browse, plan
 * 12.5i) as the backend does: `TEST_QUOTES` in the language asked, by
 * author, filtered by the exact author and by a tag when asked, the page
 * asked.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubQuoteList(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === '/api/typing/quotes',
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const lang = url.searchParams.get('lang') ?? 'en';
			const author = url.searchParams.get('author');
			const tag = url.searchParams.get('tag');
			const number = Number(url.searchParams.get('page') ?? 1);
			const limit = Number(url.searchParams.get('limit') ?? 10);
			const matching = TEST_QUOTES.filter(
				(quote) =>
					quote.lang === lang &&
					(!author || quote.author === author) &&
					(!tag || (quote.tags as readonly string[]).includes(tag))
			).sort((a, b) => a.author.localeCompare(b.author));
			return route.fulfill({
				status: 200,
				json: {
					quotes: matching.slice((number - 1) * limit, number * limit),
					count: matching.length,
				},
			});
		}
	);
	return () => asked;
}

/** Where the quotes' random route is (handoff §22). */
const RANDOM_QUOTES_PATH = '/api/typing/quotes/random';

/**
 * Answers a quote by its id (`/api/typing/quotes/:id`, plan 12.5b): one of
 * `TEST_QUOTES`, whatever the page's language (a quote is in one), or 404
 * `QUOTE_NOT_FOUND` for another id.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubQuote(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) =>
			url.pathname.startsWith('/api/typing/quotes/') &&
			url.pathname !== RANDOM_QUOTES_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const quote = TEST_QUOTES.find(
				({ _id }) => _id === url.pathname.split('/').pop()
			);
			return quote
				? route.fulfill({ status: 200, json: quote })
				: route.fulfill({
						status: 404,
						json: { error: 'Quote not found', code: 'QUOTE_NOT_FOUND' },
					});
		}
	);
	return () => asked;
}

/**
 * Answers the quotes' random route as the backend does (handoff §22): the
 * first `count` of `TEST_QUOTES` in the language asked, of the length asked
 * if one is (12.5d), none of those left out, matching the search `q` in the
 * text, the author or the work (letter case ignored); 404 `NO_MATCH` when
 * none is left.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubRandomQuotes(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === RANDOM_QUOTES_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const exclude = (url.searchParams.get('exclude') ?? '').split(',');
			const count = Number(url.searchParams.get('count') ?? 1);
			const lang = url.searchParams.get('lang') ?? 'en';
			const length = url.searchParams.get('length');
			const q = url.searchParams.get('q')?.toLowerCase();
			const left = TEST_QUOTES.filter(
				(quote) =>
					quote.lang === lang &&
					(!length || quote.length === length) &&
					!exclude.includes(quote._id) &&
					(!q ||
						[quote.text, quote.author, quote.work_title].some((field) =>
							field.toLowerCase().includes(q)
						))
			).slice(0, count);
			if (left.length === 0) {
				return route.fulfill({
					status: 404,
					json: { error: 'No matching text', code: 'NO_MATCH' },
				});
			}
			return route.fulfill({ status: 200, json: { quotes: left } });
		}
	);
	return () => asked;
}

/**
 * The library's passages the fake backend serves (plan 12.5c), as it sends
 * them: original lines by made-up authors (plan §5.4). A prose work of two
 * passages, in order, with another work's passage between them, so a
 * random one after the first isn't the work's next; and a poem of two
 * stanzas.
 */
export const TEST_PASSAGES = [
	{
		_id: 'd1e2f3a4-b5c6-4d7e-8f9a-0b1c2d3e4f5a',
		work_id: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		lang: 'en',
		title: 'The First Morning',
		position: 1,
		length: 'short',
		paragraphs: [
			'The cat on the third floor wakes before the kettle.',
			'Nobody in the building has ever seen it sleep.',
		],
		year: 1911,
	},
	{
		_id: 'f3a4b5c6-d7e8-4f9a-8b0c-2d3e4f5a6b7c',
		work_id: 'a4b5c6d7-e8f9-4a0b-9c1d-3e4f5a6b7c8d',
		work_title: 'Letters to the Fourth Floor',
		author: 'Ida Fenwick',
		form: 'prose',
		lang: 'en',
		position: 1,
		length: 'short',
		paragraphs: ['The fourth floor has opinions about the cat.'],
		year: 1923,
	},
	{
		_id: 'e2f3a4b5-c6d7-4e8f-9a0b-1c2d3e4f5a6b',
		work_id: 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a0b',
		work_title: 'Notes from the Third Floor',
		author: 'Mara Quill',
		form: 'prose',
		lang: 'en',
		position: 2,
		// another length, so the setting picks between them (12.5d)
		length: 'medium',
		paragraphs: ['By noon the cat has claimed the sunny stair.'],
		year: 1911,
	},
	{
		_id: 'c9d0e1f2-a3b4-4c5d-8e6f-7a8b9c0d1e2f',
		work_id: 'd0e1f2a3-b4c5-4d6e-9f7a-8b9c0d1e2f3a',
		work_title: 'Small Hours',
		author: 'Jules Arden',
		form: 'poem',
		lang: 'en',
		title: 'The Kettle',
		position: 1,
		length: 'short',
		paragraphs: [
			'The kettle sings at six,\nThe cat replies.',
			'And no one asks\nWhich one began.',
		],
		year: 1908,
	},
] as const;

/** Where the library's passages are (handoff §22): the list, and random. */
const PASSAGES_PATH = '/api/typing/passages';
const RANDOM_PASSAGES_PATH = '/api/typing/passages/random';

/**
 * Answers a passage by its id (`/api/typing/passages/:id`, plan 12.5c): one
 * of `TEST_PASSAGES`, whatever the page's language (a passage is in one),
 * or 404 `PASSAGE_NOT_FOUND` for another id.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubPassage(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) =>
			url.pathname.startsWith(`${PASSAGES_PATH}/`) &&
			url.pathname !== RANDOM_PASSAGES_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const passage = TEST_PASSAGES.find(
				({ _id }) => _id === url.pathname.split('/').pop()
			);
			return passage
				? route.fulfill({ status: 200, json: passage })
				: route.fulfill({
						status: 404,
						json: { error: 'Passage not found', code: 'PASSAGE_NOT_FOUND' },
					});
		}
	);
	return () => asked;
}

/**
 * A passage of `TEST_PASSAGES` as a list sends it: without its paragraphs,
 * an excerpt instead: its first paragraph on one line, ending in "…" when
 * more follows, as the backend ends a cut one (handoff §22; its cut is at
 * 150 characters, which these short texts never reach).
 *
 * @param passage - The passage.
 * @returns Its list entry.
 */
function listed({ paragraphs, ...info }: (typeof TEST_PASSAGES)[number]) {
	const first = paragraphs[0].replace(/\n/g, ' ');
	return { ...info, excerpt: paragraphs.length > 1 ? `${first}…` : first };
}

/**
 * Answers a page of a work's list (`/api/typing/passages?workId=…`, plan
 * 12.5c) as the backend does: its passages of `TEST_PASSAGES` in the
 * language asked, by position, without their paragraphs (an excerpt
 * instead), the page asked; a page past the end is empty.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubWorkPassages(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === PASSAGES_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const number = Number(url.searchParams.get('page') ?? 1);
			const limit = Number(url.searchParams.get('limit') ?? 10);
			const work = TEST_PASSAGES.filter(
				(passage) =>
					passage.work_id === url.searchParams.get('workId') &&
					passage.lang === url.searchParams.get('lang')
			).sort((a, b) => a.position - b.position);
			return route.fulfill({
				status: 200,
				json: {
					passages: work
						.slice((number - 1) * limit, number * limit)
						.map(listed),
					count: work.length,
				},
			});
		}
	);
	return () => asked;
}

/**
 * Answers the works' list route as the backend does (handoff §22; Browse's
 * Prose and Poems, plan 12.5i-2): the works of `TEST_PASSAGES`, each once,
 * with its passages counted and its first passage as a list sends it
 * (handoff §23), of the language and form asked, by author, then title, a
 * page at a time.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubWorks(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === '/api/typing/works',
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const number = Number(url.searchParams.get('page') ?? 1);
			const limit = Number(url.searchParams.get('limit') ?? 10);
			const works = new Map<string, Record<string, unknown>>();
			for (const passage of TEST_PASSAGES) {
				if (
					passage.lang !== url.searchParams.get('lang') ||
					passage.form !== url.searchParams.get('form')
				) {
					continue;
				}
				const work = works.get(passage.work_id);
				if (work) {
					work.passage_count = Number(work.passage_count) + 1;
					if (passage.position === 1) work.first_passage = listed(passage);
					continue;
				}
				works.set(passage.work_id, {
					...(passage.position === 1 && { first_passage: listed(passage) }),
					_id: passage.work_id,
					title: passage.work_title,
					author: passage.author,
					year: passage.year,
					form: passage.form,
					lang: passage.lang,
					passage_count: 1,
				});
			}
			const sorted = [...works.values()].sort(
				(a, b) =>
					String(a.author).localeCompare(String(b.author)) ||
					String(a.title).localeCompare(String(b.title))
			);
			return route.fulfill({
				status: 200,
				json: {
					works: sorted.slice((number - 1) * limit, number * limit),
					count: sorted.length,
				},
			});
		}
	);
	return () => asked;
}

/**
 * Answers the passages' random route as the backend does (handoff §22):
 * the first `count` of `TEST_PASSAGES` of the form and language asked, and
 * of the length asked if one is (12.5d), none of those left out, matching
 * the search `q` in the title, the work, the author or the text (letter
 * case ignored); 404 `NO_MATCH` when none is left.
 *
 * @param page - The test's page.
 * @returns The requests' addresses, in order.
 */
export async function stubRandomPassages(page: Page): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === RANDOM_PASSAGES_PATH,
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			const exclude = (url.searchParams.get('exclude') ?? '').split(',');
			const count = Number(url.searchParams.get('count') ?? 1);
			const lang = url.searchParams.get('lang') ?? 'en';
			const form = url.searchParams.get('form');
			const length = url.searchParams.get('length');
			const q = url.searchParams.get('q')?.toLowerCase();
			const left = TEST_PASSAGES.filter(
				(passage) =>
					passage.lang === lang &&
					(!form || passage.form === form) &&
					(!length || passage.length === length) &&
					!exclude.includes(passage._id) &&
					(!q ||
						[
							'title' in passage ? passage.title : '',
							passage.work_title,
							passage.author,
							...passage.paragraphs,
						].some((field) => field.toLowerCase().includes(q)))
			).slice(0, count);
			if (left.length === 0) {
				return route.fulfill({
					status: 404,
					json: { error: 'No matching text', code: 'NO_MATCH' },
				});
			}
			return route.fulfill({ status: 200, json: { passages: left } });
		}
	);
	return () => asked;
}

/**
 * The backend's drill lessons the fake backend serves (plan 12.5e), in its
 * order: original letter groups, each title in both languages (the route
 * gives the one asked).
 */
export const TEST_DRILLS = [
	{
		_id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
		title: { en: 'Round brackets', fr: 'Parenthèses' },
		keys: 'asdfjkl;()',
		new_keys: '()',
		paragraphs: ['(a) (s) (df) (jk)', 'a(s) d(f) (l;)'],
	},
	{
		_id: 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e',
		title: { en: 'Plus and equals', fr: 'Plus et égal' },
		keys: 'asdfjkl;+=',
		new_keys: '+=',
		paragraphs: ['a+s d=f j+k'],
	},
] as const;

/**
 * Answers the drill lessons' route (`/api/typing/drills`, handoff §22) as
 * the backend does: every lesson of `TEST_DRILLS`, in order, titled in the
 * language asked; or a 500, as an unreachable cluster answers.
 *
 * @param page - The test's page.
 * @param fails - Whether the route fails.
 * @returns The requests' addresses, in order.
 */
export async function stubDrillLessons(
	page: Page,
	fails = false
): Promise<() => URL[]> {
	const asked: URL[] = [];
	await page.route(
		(url) => url.pathname === '/api/typing/drills',
		(route) => {
			const url = new URL(route.request().url());
			asked.push(url);
			if (fails) {
				return route.fulfill({
					status: 500,
					json: { error: 'Internal server error', code: 'INTERNAL_ERROR' },
				});
			}
			const lang = url.searchParams.get('lang') === 'fr' ? 'fr' : 'en';
			return route.fulfill({
				status: 200,
				json: {
					drills: TEST_DRILLS.map((lesson, index) => ({
						...lesson,
						title: lesson.title[lang],
						position: index + 1,
					})),
				},
			});
		}
	);
	return () => asked;
}
