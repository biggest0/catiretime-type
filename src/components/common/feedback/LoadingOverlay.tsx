import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import CatLoading from '@/assets/cat_loading.gif';
import CatLoadingDark from '@/assets/cat_loading_dark.gif';
import { useAppSettings } from '@/hooks/useAppSettings';
import { cn } from '@/lib/utils';
import { makeAppInert } from '@/utils/a11y/appInert';

/** How long the fade-out lasts, in ms. Keep equal to `duration-300` below. */
const FADE_OUT_MS = 300;

interface LoadingOverlayProps {
	loading: boolean;
}

/**
 * A full-screen loading cat with "Loading...". While `loading`, the app
 * behind it is inert: nothing there can be focused, clicked or read out, so
 * no Tab stop hides under the cat (owner BI2, WCAG 2.4.11). The cat is
 * rendered in `<body>`, outside the app, so it isn't inert itself.
 *
 * It fades out when `loading` turns false, but only if it stays rendered:
 * write `<LoadingOverlay loading={isLoading} />`, not
 * `if (isLoading) return <LoadingOverlay loading />`, which removes it at
 * once. The app is usable again as soon as loading ends, while it fades. As
 * a `Suspense` fallback it simply disappears when the page is ready.
 *
 * @param props.loading - Whether something is loading.
 * @returns The overlay, or nothing once it has faded out.
 */
export function LoadingOverlay({ loading }: LoadingOverlayProps) {
	const { t } = useTranslation();
	const { isDarkMode } = useAppSettings();
	const [show, setShow] = useState(loading);

	// show at once; hide only after the fade-out has played
	useEffect(() => {
		if (loading) setShow(true);
		else {
			const timer = setTimeout(() => setShow(false), FADE_OUT_MS);
			return () => clearTimeout(timer);
		}
	}, [loading]);

	// the app is unreachable while loading. A layout effect runs before the
	// browser paints, so there's no moment where it shows under the cat and
	// can still be reached.
	useLayoutEffect(() => {
		if (loading) return makeAppInert();
	}, [loading]);

	return (
		show &&
		createPortal(
			<div
				role="status"
				className={cn(
					'fixed inset-0 z-50 flex flex-col items-center justify-center bg-background text-foreground-secondary transition-opacity duration-300',
					// fading: clicks go through to the app, as keys already do
					loading ? 'opacity-100' : 'pointer-events-none opacity-0'
				)}
			>
				{/* One <img> picked here rather than two swapped with dark:
				    classes: a hidden <img> is still downloaded. alt is empty
				    because the text below already says it's loading. */}
				<img
					src={isDarkMode ? CatLoadingDark : CatLoading}
					alt=""
					className="h-32 w-32"
				/>
				<div>{t('COMMON.LOADING')}</div>
			</div>,
			document.body
		)
	);
}
