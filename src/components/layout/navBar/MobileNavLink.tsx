import { NavLink } from 'react-router-dom';

import { cn } from '@/lib/utils';

interface MobileNavLinkProps {
	linkTo: string;
	linkLabel: string;
	state?: unknown;
	/** Current only at `linkTo` itself, not on the pages under it. */
	end?: boolean;
}

/**
 * A full-width link in the menu. The link to the current page is amber,
 * underlined (Classic) or bold (Modern) and `aria-current="page"`. The
 * menu closes by itself on any navigation (see `Header`), so the link needs
 * no click handler.
 *
 * @param props.linkTo - Where it goes (a path from `routes.ts`).
 * @param props.linkLabel - Its text, already translated.
 * @param props.state - Navigation state for the page it opens (the login
 *   link sends the page the visitor is on).
 * @returns The link.
 */
export function MobileNavLink({
	linkTo,
	linkLabel,
	state,
	end,
}: MobileNavLinkProps) {
	return (
		<NavLink
			to={linkTo}
			state={state}
			end={end}
			className={({ isActive }) =>
				cn(
					'flex items-center rounded-md px-4 py-2 transition-colors hover:bg-muted',
					// underlined (Classic) or bold (Modern) as well: the two
					// colours alone are too close to tell apart (1.5:1 in
					// light, 1.1:1 in dark)
					isActive ? 'text-brand current-item' : 'text-foreground-secondary'
				)
			}
		>
			{linkLabel}
		</NavLink>
	);
}
