// Shapes of the data the app keeps in localStorage. Stored data comes from the
// visitor's browser, so it's read through the checks in
// utils/storage/localStorageUtils.ts, never trusted as it is.

import type { LengthBand } from '@/types/contentTypes';
import type { ErrorMode, LineBreaks, Typography } from '@/types/typingTypes';
import type {
	DrillChunks,
	DrillSeconds,
	PracticeWords,
} from '@/utils/typing/typingQuery';

/** The theme the visitor picked. `system` follows the OS setting. */
export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * The visual style the visitor picked (plan 3.1): `classic`, Çatire's
 * newspaper look, or `modern`. Independent of light and dark.
 */
export type VisualStyle = 'classic' | 'modern';

/**
 * How the typing caret looks (plan 10d): a line before the character to
 * type, a line under it, or a box around it (owner, 10d: an outline, not a
 * fill, left to Claude).
 */
export type CaretStyle = 'line' | 'block' | 'underline';

/** How many lines of the text show at a time (plan 10f). */
export type VisibleLines = 3 | 5;

/**
 * How many paragraphs of an article a run takes (plan 11e, D13; owner,
 * 2026-12-25: 2a): every article has two, so 2 is a whole article, and 3
 * or 4 go on into the next one once the backend can give one (11g).
 */
export type ParagraphCount = 1 | 2 | 3 | 4;

/**
 * The length of the quotes and passages to type (plan 12.5d; owner: 1a, in
 * the settings): one of the backend's lengths, each kind by its own limits
 * (`LengthBand`), or any.
 */
export type LengthChoice = 'any' | LengthBand;

/**
 * How a drill lesson was last typed (plan 12.5h; owner: 1a): as written, a
 * random test of so many chunks, or a timed one. Drills opens with it.
 */
export type DrillMode = 'written' | 'chunks' | 'time';

/**
 * How Practice was last typed (12.13f; owner: "Remember it, as Drills"):
 * its whole text, a test of so many words, or a timed one. Practice opens
 * with it.
 */
export type PracticeMode = 'whole' | 'words' | 'time';

/**
 * The typing text's size (plan 10f)
 */
export type FontSize = 'md' | 'lg' | 'xl';

/**
 * The typing text's font (plan 10g): the visual style's own text font
 * (`style`: Tinos in Classic, Figtree in Modern), or IBM Plex Mono, a
 * monospace (owner, 10g: b3). More fonts may join (owner): each is one
 * more value here.
 */
export type TypingFont = 'style' | 'plex-mono';

/**
 * The typing settings (plan §3.5): the three a run reads (9.3f), how much
 * of an article a run takes (11e), and the display ones, each joining with
 * the component that reads it (Phase 10: the caret's in 10d, the live
 * figures' in 10e, the lines and size in 10f, the font in 10g); the drill
 * ones in Phase 12 (D22).
 */
export interface TypingSetting {
	/** Whether a wrong key holds the caret (`strict`) or moves on. */
	errorMode: ErrorMode;
	/** Whether a key standing for a character no key types counts. */
	typography: Typography;
	/** Whether a line break is typed with Enter only, or a space too. */
	lineBreaks: LineBreaks;
	/**
	 * How many paragraphs of an article a run takes (plan 11e): it chooses
	 * the text, so a change starts a new run.
	 */
	paragraphsPerRun: ParagraphCount;
	/**
	 * The length of the random quotes and passages (plan 12.5d): it chooses
	 * the next text, never the one on screen (owner: 2b).
	 */
	lengthBand: LengthChoice;
	/**
	 * How a drill lesson was last typed (plan 12.5h; owner: 1a, saved when
	 * chosen in Drills' dropdown, 2a): Drills opens on lesson 1 with it.
	 */
	drillMode: DrillMode;
	/** The last random test's chunks (12.5h): kept while another kind is used. */
	drillChunks: DrillChunks;
	/** The last timed test's seconds (12.5h): kept the same way. */
	drillSeconds: DrillSeconds;
	/**
	 * How Practice was last typed (12.13f, saved when picked in its toolbar):
	 * the home page and Practice chosen open with it.
	 */
	practiceMode: PracticeMode;
	/** Practice's last test's words (12.13f): kept while it's timed. */
	practiceWords: PracticeWords;
	/** Practice's last timed test's seconds (12.13f): kept the same way. */
	practiceSeconds: DrillSeconds;
	/** The caret's look (display). */
	caretStyle: CaretStyle;
	/**
	 * Whether the caret slides to the next character (display); never under
	 * reduced motion.
	 */
	smoothCaret: boolean;
	/** Whether the speed shows while typing (display, plan 10e). */
	showLiveWpm: boolean;
	/** Whether the accuracy shows while typing (display, plan 10e). */
	showLiveAccuracy: boolean;
	/** How many lines show at a time (display, plan 10f). */
	visibleLines: VisibleLines;
	/** The text's size (display, plan 10f). */
	fontSize: FontSize;
	/** The text's font (display, plan 10g). */
	font: TypingFont;
}

/**
 * The display settings the typing surface draws with: never part of the
 * run's settings, so changing one never starts a new run.
 */
export type TypingDisplay = Pick<
	TypingSetting,
	| 'caretStyle'
	| 'smoothCaret'
	| 'showLiveWpm'
	| 'showLiveAccuracy'
	| 'visibleLines'
	| 'fontSize'
	| 'font'
>;

/**
 * Display and typing settings, saved under `APP_SETTING`. A new field
 * needs a default and a check in `getAppSetting()`, so a visitor who saved
 * before the field existed still gets a complete object.
 */
export interface AppSetting {
	themeMode: ThemeMode;
	visualStyle: VisualStyle;
	typing: TypingSetting;
}
