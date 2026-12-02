import { useTranslation } from 'react-i18next';

import { buttonVariants } from '@/components/ui/buttonVariants';

/**
 * What `RouteErrorBoundary` shows when a page can't render: a short message
 * and a reload button. A separate component because the boundary has to be a
 * class, and only function components can call `useTranslation()`.
 *
 * The message is the page's `h1`, as every page has one: after a navigation
 * to a page that fails, `RouteFocus` puts focus on it, so a screen reader
 * says what happened. Without a heading, focus went to `<main>`, which has
 * no name, and nothing was read out.
 *
 * @returns The message and the reload button.
 */
export function RouteErrorFallback() {
	const { t } = useTranslation();

	return (
		<section className="flex flex-col items-center gap-4 py-16 text-center">
			{/* Drawn as the sentence it is, not as a title: these classes undo
			    the heading font, bold and line height that index.css gives
			    every h1. */}
			<h1 className="font-body font-normal leading-normal text-foreground-secondary">
				{t('COMMON.PAGE_ERROR')}
			</h1>
			<button
				type="button"
				onClick={() => window.location.reload()}
				className={buttonVariants({ variant: 'default', size: 'sm' })}
			>
				{t('COMMON.RELOAD')}
			</button>
		</section>
	);
}
