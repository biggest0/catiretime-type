import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

interface SectionErrorMessageProps {
	/**
	 * What failed, in the caller's words, e.g. "Couldn't load the article.",
	 * and a link on from there if it has one (the typing page's, 11g-2: 2b).
	 */
	message: ReactNode;
	/** Asks again: the failed query's `refetch`. */
	onRetry: () => void;
	/** Extra classes (spacing), merged last. */
	className?: string;
}

/**
 * The message in place of something that failed to load, with Try Again
 * (ported from Çatire's, plan 11d: 3a). Çatire's says "Couldn't load this
 * section." itself and draws Try Again as an underlined word; here the
 * caller says what failed, and Try Again is the app's own button, so it
 * looks and behaves like every other one (its label, its focus ring). The
 * text's colour and size are the container's.
 *
 * @param props.message - What failed.
 * @param props.onRetry - Called once per click of Try Again.
 * @param props.className - Extra classes, merged last.
 * @returns The message and its button.
 */
export function SectionErrorMessage({
	message,
	onRetry,
	className,
}: SectionErrorMessageProps) {
	const { t } = useTranslation();

	return (
		<div className={className}>
			<p>{message}</p>
			<Button
				type="button"
				variant="outline"
				size="sm"
				className="mt-2"
				onClick={onRetry}
			>
				{t('COMMON.RETRY')}
			</Button>
		</div>
	);
}
