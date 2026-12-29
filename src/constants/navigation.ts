import { PAGE_ROUTES } from '@/constants/routes';

/**
 * The app's sections, in the order the menu shows them (the header's ☰,
 * at every width since 0.7.1). An app adds or removes a section here, never in
 * the JSX. `labelKey` is the i18n key of its name; `signedInOnly` hides it from
 * signed-out visitors (read through `useNavSections()`). Type is the home page,
 * where the visitor types; Browse is the catalogue (plan D21); Stats is the
 * visitor's own results (plan 7.2e).
 */
// `as const` keeps the label keys as literals, which the typed t() requires
export const NAV_SECTIONS = [
	{ path: PAGE_ROUTES.HOME, labelKey: 'NAVIGATION.TYPE', signedInOnly: false },
	{
		path: PAGE_ROUTES.BROWSE,
		labelKey: 'NAVIGATION.BROWSE',
		signedInOnly: false,
	},
	{ path: PAGE_ROUTES.STATS, labelKey: 'NAVIGATION.STATS', signedInOnly: true },
] as const satisfies readonly {
	path: string;
	labelKey: string;
	signedInOnly: boolean;
}[];
