// Shapes of the data the app keeps in localStorage. Stored data comes from the
// visitor's browser, so it's read through the checks in
// utils/storage/localStorageUtils.ts, never trusted as it is.

import type { ErrorMode, LineBreaks, Typography } from '@/types/typingTypes';

/** The theme the visitor picked. `system` follows the OS setting. */
export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * The visual style the visitor picked (plan 3.1): `classic`, Çatire's
 * newspaper look, or `modern`. Independent of light and dark.
 */
export type VisualStyle = 'classic' | 'modern';

/**
 * The typing settings (plan §3.5). So far the three a run reads (9.3f);
 * the display ones join with the components that read them (Phase 10), the
 * drill ones in Phase 12 (D22).
 */
export interface TypingSetting {
	/** Whether a wrong key holds the caret (`strict`) or moves on. */
	errorMode: ErrorMode;
	/** Whether a key standing for a character no key types counts. */
	typography: Typography;
	/** Whether a line break is typed with Enter only, or a space too. */
	lineBreaks: LineBreaks;
}

/**
 * Display and typing settings, saved under `APP_SETTING`. A new field needs a default
 * and a check in `getAppSetting()`, so a visitor who saved before the field
 * existed still gets a complete object.
 */
export interface AppSetting {
	themeMode: ThemeMode;
	visualStyle: VisualStyle;
	typing: TypingSetting;
}
