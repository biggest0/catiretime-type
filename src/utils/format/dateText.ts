import type { Language } from '@/i18n/types';

/**
 * A date as the visitor reads it (plan 11f): in the page's language, the
 * month in words ("Mar 27, 2026", "27 mars 2026"), in the visitor's own
 * time zone (the backend's dates are moments: 04:30 UTC is still the day
 * before on the Pacific coast). `Intl` writes it, as it writes numbers.
 *
 * @param iso - The backend's ISO timestamp.
 * @param language - The page's language.
 * @returns The date, or `null` when the value is no date.
 */
export function dateText(iso: string, language: Language): string | null {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return null;
	return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(
		date
	);
}
