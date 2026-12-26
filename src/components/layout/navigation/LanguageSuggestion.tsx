import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { TEXT_LINK } from '@/components/ui/textLink';
import { languageFromAddress, localePath } from '@/i18n/languageAddress';
import type { Language } from '@/i18n/types';

interface LanguageSuggestionProps {
	/** The visitor's own language as they arrived (`VISITOR_LANGUAGE`). */
	visitorLanguage: Language;
}

/**
 * One line offering visitors this page in their own language, when the
 * page's address has another ("Aussi en français" on `/` for a French
 * visitor): a link, never a redirect, which search engines and visitors
 * who chose this version would suffer from (owner, plan 4.6 CK (a)); the
 * address's query and `#place` come along (plan 11d). It's written in the
 * visitor's language, and marked so (`lang`), whatever the page's. It
 * belongs to the page the visitor arrived on: gone once they move on, and
 * not offered on the pages they reach after.
 *
 * @param props.visitorLanguage - The visitor's own language as they arrived.
 * @returns The line, or nothing.
 */
export function LanguageSuggestion({
	visitorLanguage,
}: LanguageSuggestionProps) {
	const { i18n } = useTranslation();
	const location = useLocation();
	// the entry the visitor arrived on; Back to it shows the line again
	const [arrivalKey] = useState(location.key);

	const pageLanguage = languageFromAddress(location.pathname);
	if (
		location.key !== arrivalKey ||
		!pageLanguage ||
		pageLanguage === visitorLanguage
	) {
		return null;
	}

	return (
		<p lang={visitorLanguage} className="pt-4 text-sm">
			<Link
				// the query and the place too: the same page in the other
				// language, the same text on the typing page (plan 11d)
				to={{
					pathname: localePath(location.pathname, visitorLanguage),
					search: location.search,
					hash: location.hash,
				}}
				className={TEXT_LINK}
			>
				{/* the visitor's language's own text, whatever the page's */}
				{i18n.getFixedT(visitorLanguage)('COMMON.ALSO_IN_LANGUAGE')}
			</Link>
		</p>
	);
}
