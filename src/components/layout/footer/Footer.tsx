import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { SocialMediaLinks } from '@/components/common/social/SocialMediaLinks';
import { PAGE_ROUTES } from '@/constants/routes';
import { PARENT_SITE } from '@/constants/site';

/**
 * The site footer, below every page: one row, the copyright notice (whose
 * name links to Çatire Time) and the privacy link in the middle, Çatire's
 * social links at the right edge, the left kept for later (owner, Type
 * 12.5j-3: "Footer can be simplified"; 3). The app's name, its tagline and
 * the style picker went with it (2a): the wordmark names the app, and the
 * style is in the menu, at every width since 0.7.1, and on the account
 * page. Its links sit in a `<div>`, not a `<nav>`: the menu's section links
 * are the page's one unnamed navigation landmark.
 *
 * @returns The footer.
 */
export function Footer() {
	const { t } = useTranslation();
	// Read from the visitor's clock, so the notice never needs a yearly edit
	// (Çatire types the year into its translation files).
	const year = new Date().getFullYear();

	return (
		<footer className="mx-auto mt-6 w-full max-w-page border-t border-border-subtle bg-background transition-colors duration-200">
			{/* From sm, three columns, the outer two as wide, so the middle is
			    centred; the left is empty. Below sm the row can't keep the
			    middle centred with the links beside it (it needs up to 512 px,
			    French in Modern: measured), so two centred lines, the links
			    under (owner, 12.5j-3: 1a) */}
			<div className="flex flex-col items-center gap-4 px-4 py-6 text-sm text-muted-foreground sm:grid sm:grid-cols-[1fr_auto_1fr]">
				<div className="flex flex-wrap justify-center gap-x-6 gap-y-2 sm:col-start-2">
					{/* A brand name and a year, the same in every language, so no
					    translation key. The name is underlined: inside a line of
					    text, a link needs a cue besides colour (WCAG F73). */}
					<span className="shrink-0">
						<a
							href={PARENT_SITE.url}
							className="underline transition-colors hover:text-foreground"
						>
							{PARENT_SITE.name}
						</a>{' '}
						© {year}
					</span>
					<Link
						to={PAGE_ROUTES.PRIVACY}
						className="transition-colors hover:text-foreground"
					>
						{t('FOOTER.PRIVACY')}
					</Link>
				</div>
				<SocialMediaLinks className="sm:justify-self-end" />
			</div>
		</footer>
	);
}
