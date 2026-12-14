/**
 * The app's identity. An app built from this one changes `SITE_NAME` and
 * `APP_ID`, and starts with `SEARCH_INDEXING` off until its own launch; the
 * Çatire links (`PARENT_SITE`, `SOCIAL_PROFILES`) are shared by every app.
 *
 * `index.html` can't import this module, so its `<title>` and `og:` tags hold
 * copies of `SITE_NAME`: change a value here, then there.
 */

/** The app's name. A brand name, so it is the same in every UI language. */
export const SITE_NAME = 'Çatire Type';

/**
 * The short id the backend knows this app by. It starts the Google sign-in
 * state, and the requests that send an email carry it as `app`, so the
 * backend returns the visitor, and points the email's link, to this app and
 * not another Çatire app. Lowercase letters only; the backend holds the
 * matching entry.
 */
export const APP_ID = 'type';

/**
 * Whether search engines may list the site's pages. `false` until launch
 * (plan 5.3c; plan 15.2 sets it to `true`): every page then says `noindex`,
 * in the built HTML and once the app runs (`robotsDirective`). Pages kept
 * out of search for their own reasons stay out either way. Never use
 * `robots.txt` for this: a blocked page's `noindex` is never read.
 */
export const SEARCH_INDEXING = false;

/** Çatire Time, the site this app belongs to. The footer links to it. */
export const PARENT_SITE = {
	name: 'Çatire Time',
	url: 'https://www.catiretime.com',
} as const;

/**
 * Çatire's contact address, shared by every Çatire app like `PARENT_SITE`:
 * where the privacy page sends questions and requests about personal data.
 */
export const CONTACT_EMAIL = 'catirecontact@gmail.com';

/**
 * Çatire's social profiles, shared by every Çatire app like `PARENT_SITE`.
 * `SocialMediaLinks` shows them as icon links and picks each icon by `id`.
 */
export const SOCIAL_PROFILES = [
	{
		id: 'instagram',
		label: 'Instagram',
		url: 'https://www.instagram.com/catiretime',
	},
	{ id: 'x', label: 'X', url: 'https://x.com/catiretime' },
	{
		id: 'youtube',
		label: 'YouTube',
		url: 'https://www.youtube.com/@catiretime',
	},
] as const;

/** The `id` of a profile in `SOCIAL_PROFILES`. */
export type SocialProfileId = (typeof SOCIAL_PROFILES)[number]['id'];
