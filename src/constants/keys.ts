// Cookies: set by the backend, only read here.

/**
 * The backend's session hint (`1`): set with the session's HttpOnly cookies,
 * readable on every Çatire app's host, cleared at sign-out. Its name is the
 * backend's, shared by every Çatire app. It only says a session may exist:
 * page code never deletes it (two tabs refreshing at once could lose a valid
 * session's hint), and the backend never trusts it.
 */
export const SHARED_SESSION_COOKIE = 'catire_session';

// localStorage keys. Each one names data already saved in visitors' browsers:
// renaming a key silently loses what they stored under the old name.

/** The signed-in user, saved at login so a reload knows who was signed in. */
export const AUTH_USER = 'auth_user';

/**
 * Display settings such as the theme (`AppSetting`). The theme script in
 * index.html repeats this value.
 */
export const APP_SETTING = 'appSetting';

/**
 * The UI language the visitor picked. i18next's language detector reads and
 * writes it; the value is the detector's default name.
 */
export const UI_LANGUAGE = 'i18nextLng';

// sessionStorage keys: one value per tab, cleared when the tab closes.

/**
 * The random value sent along with a Google sign-in. The page Google returns
 * to compares it with what comes back, so a return nobody started here is
 * refused.
 */
export const GOOGLE_OAUTH_STATE = 'google_oauth_state';

/**
 * The page a Google sign-in started from, saved next to its state, so the
 * visitor comes back to it after the trip through Google.
 */
export const GOOGLE_OAUTH_RETURN_TO = 'google_oauth_return_to';

/**
 * The emailed verification link's token, once the backend has accepted it.
 * A token works once: reloading the same link reads this instead of sending
 * the spent token again, which the backend would refuse.
 */
export const VERIFIED_EMAIL_TOKEN = 'verified_email_token';

/**
 * When this tab last reloaded itself to replace page files a deploy removed
 * (`RouteErrorBoundary`), so it never reloads in a loop.
 */
export const ROUTE_RELOAD_ATTEMPTED = 'routeReloadAttempted';

/**
 * The texts this tab has shown, by kind (plan 11g), so a text picked at
 * random is one not seen yet: no repeat until every one has been. Gone
 * with the tab, as a visit's memory should be.
 */
export const SEEN_TEXTS = 'seenTexts';
