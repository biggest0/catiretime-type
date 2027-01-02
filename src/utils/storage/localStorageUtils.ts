import { APP_SETTING } from '@/constants/keys';
import type {
	AppSetting,
	CaretStyle,
	DrillMode,
	FontSize,
	LengthChoice,
	ParagraphCount,
	PracticeMode,
	ThemeMode,
	TypingFont,
	TypingSetting,
	VisibleLines,
	VisualStyle,
} from '@/types/localStorageTypes';
import type { ErrorMode, LineBreaks, Typography } from '@/types/typingTypes';
import {
	DRILL_CHUNKS,
	DRILL_SECONDS,
	type DrillChunks,
	type DrillSeconds,
	PRACTICE_WORDS,
	type PracticeWords,
} from '@/utils/typing/typingQuery';

/** The typing settings a first-time visitor gets (plan §3.5). */
const DEFAULT_TYPING: TypingSetting = {
	errorMode: 'lenient',
	typography: 'relaxed',
	// a space where a line ends, Enter still taken there (owner, 12.9:
	// "Default for line ends lets do space instead of enter")
	lineBreaks: 'space',
	paragraphsPerRun: 1,
	lengthBand: 'any',
	// a lesson as written (Drills' first visit); its tests' last lengths the
	// address's defaults (12.4c: 25 chunks, 30 seconds)
	drillMode: 'written',
	drillChunks: 25,
	drillSeconds: 30,
	// Practice's whole text; 25 words, 30 seconds for its tests (12.13f)
	practiceMode: 'whole',
	practiceWords: 25,
	practiceSeconds: 30,
	caretStyle: 'line',
	smoothCaret: true,
	showLiveWpm: true,
	showLiveAccuracy: false,
	visibleLines: 3,
	// owner, 12.9: "default for text size, lets do extra large" (Medium from
	// 10f)
	fontSize: 'xl',
	font: 'style',
};

/**
 * What a first-time visitor gets. The theme script in index.html repeats
 * the theme's and the style's defaults: change them together.
 */
const DEFAULT_APP_SETTING: AppSetting = {
	themeMode: 'system',
	visualStyle: 'classic',
	typing: DEFAULT_TYPING,
};

/**
 * The defaults, as a new object: its `typing` group is new too, so a caller
 * that changes what it got never changes the defaults.
 *
 * @returns A copy of `DEFAULT_APP_SETTING`.
 */
function defaultSetting(): AppSetting {
	return { ...DEFAULT_APP_SETTING, typing: { ...DEFAULT_TYPING } };
}

/**
 * Checks that a stored value is one of the theme modes.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'light'`, `'dark'` or `'system'`.
 */
function isThemeMode(value: unknown): value is ThemeMode {
	return value === 'light' || value === 'dark' || value === 'system';
}

/**
 * Checks that a stored value is one of the visual styles.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'classic'` or `'modern'`.
 */
function isVisualStyle(value: unknown): value is VisualStyle {
	return value === 'classic' || value === 'modern';
}

/**
 * Checks that a stored value is one of the error modes.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'lenient'` or `'strict'`.
 */
function isErrorMode(value: unknown): value is ErrorMode {
	return value === 'lenient' || value === 'strict';
}

/**
 * Checks that a stored value is one of the typographies.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'relaxed'` or `'exact'`.
 */
function isTypography(value: unknown): value is Typography {
	return value === 'relaxed' || value === 'exact';
}

/**
 * Checks that a stored value is one of the ways to type a line break.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'enter'` or `'space'`.
 */
function isLineBreaks(value: unknown): value is LineBreaks {
	return value === 'enter' || value === 'space';
}

/**
 * Checks that a stored value is one of the caret's looks (plan 10d).
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'line'`, `'block'` or `'underline'`.
 */
function isCaretStyle(value: unknown): value is CaretStyle {
	return value === 'line' || value === 'block' || value === 'underline';
}

/**
 * Checks that a stored value is one of the line counts (plan 10f): the
 * numbers 3 or 5 only.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `3` or `5`.
 */
function isVisibleLines(value: unknown): value is VisibleLines {
	return value === 3 || value === 5;
}

/**
 * Checks that a stored value is one of the paragraph counts (plan 11e): the
 * numbers 1 to 4 only.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `1`, `2`, `3` or `4`.
 */
function isParagraphCount(value: unknown): value is ParagraphCount {
	return value === 1 || value === 2 || value === 3 || value === 4;
}

/**
 * Checks that a stored value is one of the lengths offered for quotes and
 * passages (plan 12.5d), by its value.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'any'`, `'short'`, `'medium'` or `'long'`.
 */
function isLengthChoice(value: unknown): value is LengthChoice {
	return (
		value === 'any' ||
		value === 'short' ||
		value === 'medium' ||
		value === 'long'
	);
}

/**
 * Checks that a stored value is one of the ways a drill lesson is typed
 * (plan 12.5h).
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'written'`, `'chunks'` or `'time'`.
 */
function isDrillMode(value: unknown): value is DrillMode {
	return value === 'written' || value === 'chunks' || value === 'time';
}

/**
 * Checks that a stored value is one of the ways Practice is typed (12.13f).
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'whole'`, `'words'` or `'time'`.
 */
function isPracticeMode(value: unknown): value is PracticeMode {
	return value === 'whole' || value === 'words' || value === 'time';
}

/**
 * Checks that a stored value is one of the word counts offered (12.13f,
 * `PRACTICE_WORDS`), as a number.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `10`, `25`, `50` or `100`.
 */
function isPracticeWords(value: unknown): value is PracticeWords {
	return PRACTICE_WORDS.some((count) => count === value);
}

/**
 * Checks that a stored value is one of the chunk counts offered (plan
 * 12.5h, `DRILL_CHUNKS`), as a number.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `10`, `25`, `50` or `100`.
 */
function isDrillChunks(value: unknown): value is DrillChunks {
	return DRILL_CHUNKS.some((count) => count === value);
}

/**
 * Checks that a stored value is one of the durations offered (plan 12.5h,
 * `DRILL_SECONDS`), as a number.
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `15`, `30`, `60` or `120`.
 */
function isDrillSeconds(value: unknown): value is DrillSeconds {
	return DRILL_SECONDS.some((seconds) => seconds === value);
}

/**
 * Checks that a stored value is one of the text sizes (plan 10f).
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'md'`, `'lg'` or `'xl'`.
 */
function isFontSize(value: unknown): value is FontSize {
	return value === 'md' || value === 'lg' || value === 'xl';
}

/**
 * Checks that a stored value is one of the typing fonts (plan 10g).
 *
 * @param value - Whatever was found in storage.
 * @returns `true` for `'style'` or `'plex-mono'`.
 */
function isTypingFont(value: unknown): value is TypingFont {
	return value === 'style' || value === 'plex-mono';
}

/**
 * A stored on/off setting: a real boolean only, so `"false"` or `0` isn't
 * taken for one.
 *
 * @param value - Whatever was found in storage.
 * @param fallback - The default.
 * @returns The stored boolean, or the default.
 */
function readBoolean(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

/**
 * Reads the stored typing group, field by field, as `getAppSetting()` reads
 * the rest (plan 9.3f).
 *
 * @param stored - Whatever was found under `typing`.
 * @returns A new group: each valid field kept, the rest their defaults
 *   (all of them when there's no group, or it isn't an object).
 */
function readTyping(stored: unknown): TypingSetting {
	if (typeof stored !== 'object' || stored === null) {
		return { ...DEFAULT_TYPING };
	}
	const {
		errorMode,
		typography,
		lineBreaks,
		paragraphsPerRun,
		lengthBand,
		drillMode,
		drillChunks,
		drillSeconds,
		practiceMode,
		practiceWords,
		practiceSeconds,
		caretStyle,
		smoothCaret,
		showLiveWpm,
		showLiveAccuracy,
		visibleLines,
		fontSize,
		font,
	} = stored as Record<string, unknown>;
	return {
		errorMode: isErrorMode(errorMode) ? errorMode : DEFAULT_TYPING.errorMode,
		typography: isTypography(typography)
			? typography
			: DEFAULT_TYPING.typography,
		lineBreaks: isLineBreaks(lineBreaks)
			? lineBreaks
			: DEFAULT_TYPING.lineBreaks,
		paragraphsPerRun: isParagraphCount(paragraphsPerRun)
			? paragraphsPerRun
			: DEFAULT_TYPING.paragraphsPerRun,
		lengthBand: isLengthChoice(lengthBand)
			? lengthBand
			: DEFAULT_TYPING.lengthBand,
		drillMode: isDrillMode(drillMode) ? drillMode : DEFAULT_TYPING.drillMode,
		drillChunks: isDrillChunks(drillChunks)
			? drillChunks
			: DEFAULT_TYPING.drillChunks,
		drillSeconds: isDrillSeconds(drillSeconds)
			? drillSeconds
			: DEFAULT_TYPING.drillSeconds,
		practiceMode: isPracticeMode(practiceMode)
			? practiceMode
			: DEFAULT_TYPING.practiceMode,
		practiceWords: isPracticeWords(practiceWords)
			? practiceWords
			: DEFAULT_TYPING.practiceWords,
		// the same four durations as a drill's
		practiceSeconds: isDrillSeconds(practiceSeconds)
			? practiceSeconds
			: DEFAULT_TYPING.practiceSeconds,
		caretStyle: isCaretStyle(caretStyle)
			? caretStyle
			: DEFAULT_TYPING.caretStyle,
		smoothCaret: readBoolean(smoothCaret, DEFAULT_TYPING.smoothCaret),
		showLiveWpm: readBoolean(showLiveWpm, DEFAULT_TYPING.showLiveWpm),
		showLiveAccuracy: readBoolean(
			showLiveAccuracy,
			DEFAULT_TYPING.showLiveAccuracy
		),
		visibleLines: isVisibleLines(visibleLines)
			? visibleLines
			: DEFAULT_TYPING.visibleLines,
		fontSize: isFontSize(fontSize) ? fontSize : DEFAULT_TYPING.fontSize,
		font: isTypingFont(font) ? font : DEFAULT_TYPING.font,
	};
}

/**
 * Reads the saved settings. Never throws: missing, corrupt or unreadable
 * storage gives the defaults, and a field that is missing or invalid gets
 * its own default.
 *
 * @returns A new settings object, safe for the caller to change.
 */
export function getAppSetting(): AppSetting {
	try {
		const raw = localStorage.getItem(APP_SETTING);
		if (raw === null) return defaultSetting();

		// a bare string, number or null has no fields to read
		const stored: unknown = JSON.parse(raw);
		if (typeof stored !== 'object' || stored === null) {
			return defaultSetting();
		}

		// keep each stored field only if it's valid; unknown keys are dropped,
		// so they aren't saved back forever
		// (a setting saved before the style existed has none: Classic; one
		// saved before the typing settings, the typing defaults)
		const { themeMode, visualStyle, typing } = stored as Record<
			string,
			unknown
		>;
		return {
			themeMode: isThemeMode(themeMode)
				? themeMode
				: DEFAULT_APP_SETTING.themeMode,
			visualStyle: isVisualStyle(visualStyle)
				? visualStyle
				: DEFAULT_APP_SETTING.visualStyle,
			typing: readTyping(typing),
		};
	} catch (error) {
		// corrupt JSON, or storage the browser blocks (cookies disabled)
		console.error('Could not read the app settings:', error);
		return defaultSetting();
	}
}

/**
 * Saves the settings. A failure (storage full or blocked) is logged, not
 * thrown: the change still shows until the page is reloaded.
 *
 * @param setting - The complete settings to save.
 */
export function setAppSetting(setting: AppSetting): void {
	try {
		localStorage.setItem(APP_SETTING, JSON.stringify(setting));
	} catch (error) {
		console.error('Could not save the app settings:', error);
	}
}
