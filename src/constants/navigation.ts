import { PAGE_ROUTES } from '@/constants/routes';

/**
 * The app's sections, in the order the header's section bar and the phone
 * menu show them. An app adds or removes a section here, never in the JSX.
 * `labelKey` is the i18n key of its name. Type is the home page, where the
 * visitor types; Browse is the catalogue (plan D21). `NAVIGATION.HOME` stays
 * the house icon's name.
 */
// `as const` keeps the label keys as literals, which the typed t() requires
export const NAV_SECTIONS = [
	{ path: PAGE_ROUTES.HOME, labelKey: 'NAVIGATION.TYPE' },
	{ path: PAGE_ROUTES.BROWSE, labelKey: 'NAVIGATION.BROWSE' },
] as const satisfies readonly { path: string; labelKey: string }[];
