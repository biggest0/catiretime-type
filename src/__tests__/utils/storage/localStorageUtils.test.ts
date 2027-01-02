import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { APP_SETTING } from '@/constants/keys';
import {
	getAppSetting,
	setAppSetting,
} from '@/utils/storage/localStorageUtils';

/** The typing settings a first-time visitor gets (plan §3.5, 9.3f, 10d). */
const TYPING_DEFAULTS = {
	errorMode: 'lenient',
	typography: 'relaxed',
	// a space where a line ends (owner, 12.9: "Default for line ends lets
	// do space instead of enter")
	lineBreaks: 'space',
	// one paragraph of an article a run (plan 11e, D13)
	paragraphsPerRun: 1,
	// quotes and passages of any length (plan 12.5d)
	lengthBand: 'any',
	// a drill lesson as written; 25 chunks, 30 seconds for its tests (12.5h)
	drillMode: 'written',
	drillChunks: 25,
	drillSeconds: 30,
	practiceMode: 'whole',
	practiceWords: 25,
	practiceSeconds: 30,
	caretStyle: 'line',
	smoothCaret: true,
	showLiveWpm: true,
	showLiveAccuracy: false,
	visibleLines: 3,
	// owner, 12.9: "default for text size, lets do extra large" (Medium
	// from 10f)
	fontSize: 'xl',
	// the style's own font (plan 10g)
	font: 'style',
};

/** What a first-time visitor gets. */
const DEFAULTS = {
	themeMode: 'system',
	visualStyle: 'classic',
	typing: TYPING_DEFAULTS,
};

beforeEach(() => {
	// the readers log what they recover from; keep the test output clean
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('getAppSetting', () => {
	it('returns the defaults when nothing is saved', () => {
		expect(getAppSetting()).toEqual(DEFAULTS);
	});

	it.each(['light', 'dark', 'system'])('returns a saved %s theme', (mode) => {
		localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode: mode }));

		expect(getAppSetting()).toEqual({
			themeMode: mode,
			visualStyle: 'classic',
			typing: TYPING_DEFAULTS,
		});
	});

	it.each(['classic', 'modern'])(
		'returns a saved %s style (plan 3.3)',
		(style) => {
			localStorage.setItem(
				APP_SETTING,
				JSON.stringify({ themeMode: 'dark', visualStyle: style })
			);

			expect(getAppSetting()).toEqual({
				themeMode: 'dark',
				visualStyle: style,
				typing: TYPING_DEFAULTS,
			});
		}
	);

	it('reads a setting saved before the style existed, as Classic', () => {
		// every visitor who saved a theme before Phase 3 has this shape
		localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode: 'dark' }));

		expect(getAppSetting()).toEqual({
			themeMode: 'dark',
			visualStyle: 'classic',
			typing: TYPING_DEFAULTS,
		});
	});

	it.each([['fancy'], [42], [null]])(
		'gives an invalid style (%s) its default, keeping the theme',
		(visualStyle) => {
			localStorage.setItem(
				APP_SETTING,
				JSON.stringify({ themeMode: 'light', visualStyle })
			);

			expect(getAppSetting()).toEqual({
				themeMode: 'light',
				visualStyle: 'classic',
				typing: TYPING_DEFAULTS,
			});
		}
	);

	it('returns the defaults when the saved data is corrupt', () => {
		localStorage.setItem(APP_SETTING, '{not json');

		expect(getAppSetting()).toEqual(DEFAULTS);
		expect(console.error).toHaveBeenCalled();
	});

	it.each(['5', '"dark"', 'null'])(
		'returns the defaults when the saved value %s is not an object',
		(raw) => {
			localStorage.setItem(APP_SETTING, raw);

			expect(getAppSetting()).toEqual(DEFAULTS);
		}
	);

	it.each([['purple'], [42], [null]])(
		'gives an invalid theme mode (%s) its default',
		(themeMode) => {
			localStorage.setItem(APP_SETTING, JSON.stringify({ themeMode }));

			expect(getAppSetting()).toEqual(DEFAULTS);
		}
	);

	it('drops keys it does not know', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ themeMode: 'dark', homeLayout: { visible: {} } })
		);

		expect(getAppSetting()).toEqual({
			themeMode: 'dark',
			visualStyle: 'classic',
			typing: TYPING_DEFAULTS,
		});
	});

	it('returns the defaults when the browser blocks storage', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('Access denied', 'SecurityError');
		});

		expect(getAppSetting()).toEqual(DEFAULTS);
	});

	it('returns a new object each time, so changing one leaves the next', () => {
		const first = getAppSetting();
		first.themeMode = 'dark';

		expect(getAppSetting()).toEqual(DEFAULTS);
	});
});

describe('getAppSetting: the typing settings (plan 9.3f)', () => {
	/**
	 * Saves a setting with the given `typing` group, as another version of
	 * the app (or a hand edit) could have left it.
	 *
	 * @param typing - Whatever is saved under `typing`.
	 */
	function saveTyping(typing: unknown) {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ themeMode: 'dark', visualStyle: 'modern', typing })
		);
	}

	it('reads a setting saved before they existed, with their defaults', () => {
		localStorage.setItem(
			APP_SETTING,
			JSON.stringify({ themeMode: 'dark', visualStyle: 'modern' })
		);

		expect(getAppSetting()).toEqual({
			themeMode: 'dark',
			visualStyle: 'modern',
			typing: TYPING_DEFAULTS,
		});
	});

	it.each([
		['errorMode', 'strict'],
		['typography', 'exact'],
		// the old default, no longer the default since 12.9
		['lineBreaks', 'enter'],
		['paragraphsPerRun', 2],
		['paragraphsPerRun', 4],
		['lengthBand', 'short'],
		['lengthBand', 'medium'],
		['lengthBand', 'long'],
		['drillMode', 'chunks'],
		['drillMode', 'time'],
		['drillChunks', 10],
		['drillChunks', 100],
		['drillSeconds', 15],
		['drillSeconds', 120],
		// Practice's last test (12.13e-f)
		['practiceMode', 'words'],
		['practiceMode', 'time'],
		['practiceWords', 10],
		['practiceWords', 100],
		['practiceSeconds', 15],
		['practiceSeconds', 120],
		['caretStyle', 'block'],
		['caretStyle', 'underline'],
		['smoothCaret', false],
		['showLiveWpm', false],
		['showLiveAccuracy', true],
		['visibleLines', 5],
		['fontSize', 'lg'],
		// the old default, Medium (Extra Large the default since 12.9)
		['fontSize', 'md'],
		['font', 'plex-mono'],
	])('keeps a saved %s (%s), the others at their defaults', (field, value) => {
		saveTyping({ [field]: value });

		expect(getAppSetting().typing).toEqual({
			...TYPING_DEFAULTS,
			[field]: value,
		});
	});

	it.each([
		['errorMode', 'harsh'],
		['typography', 42],
		['lineBreaks', null],
		// only the four counts offered, and as numbers
		['paragraphsPerRun', 0],
		['paragraphsPerRun', 5],
		['paragraphsPerRun', 1.5],
		['paragraphsPerRun', '2'],
		// only the four choices, by their values (plan 12.5d)
		['lengthBand', 'tiny'],
		['lengthBand', 'Short'],
		['lengthBand', 1],
		// only the choices offered, by their values, the numbers as numbers
		// (plan 12.5h)
		['drillMode', 'Time'],
		['drillMode', 'random'],
		['drillChunks', 20],
		['drillChunks', '25'],
		['drillSeconds', 45],
		['drillSeconds', '30'],
		// Practice's, the same way (12.13f): a drill's "written" is no
		// Practice mode
		['practiceMode', 'Words'],
		['practiceMode', 'written'],
		['practiceWords', 20],
		['practiceWords', '25'],
		['practiceSeconds', 45],
		['caretStyle', 'bar'],
		// only a real boolean: a string or a number isn't one
		['smoothCaret', 'false'],
		['smoothCaret', 0],
		['showLiveWpm', 'no'],
		['showLiveAccuracy', 1],
		// only the two counts offered, and as numbers
		['visibleLines', 4],
		['visibleLines', '5'],
		['fontSize', 'huge'],
		// a font by its value, never its name
		['font', 'IBM Plex Mono'],
		['font', 'mono'],
	])(
		'gives an invalid %s (%s) its default, keeping the others',
		(field, value) => {
			// two fields off their defaults (Enter since 12.9's Space), which
			// a wrong value elsewhere leaves as they were
			saveTyping({ typography: 'exact', lineBreaks: 'enter', [field]: value });

			expect(getAppSetting().typing).toEqual({
				...TYPING_DEFAULTS,
				typography: field === 'typography' ? 'relaxed' : 'exact',
				lineBreaks: field === 'lineBreaks' ? 'space' : 'enter',
			});
		}
	);

	it.each([['strict'], [42], [null], [['strict']]])(
		'gives the defaults when the saved group (%s) is not an object',
		(typing) => {
			saveTyping(typing);

			expect(getAppSetting()).toEqual({
				themeMode: 'dark',
				visualStyle: 'modern',
				typing: TYPING_DEFAULTS,
			});
		}
	);

	it('drops keys it does not know', () => {
		saveTyping({ errorMode: 'strict', soundOn: true });

		expect(getAppSetting().typing).toEqual({
			...TYPING_DEFAULTS,
			errorMode: 'strict',
		});
	});

	it.each([
		['nothing is saved', () => {}],
		['the saved group is broken', () => saveTyping(null)],
	])(
		'returns a new group each time, so changing one leaves the next (%s)',
		(_, save) => {
			save();
			getAppSetting().typing.errorMode = 'strict';

			expect(getAppSetting().typing).toEqual(TYPING_DEFAULTS);
		}
	);
});

describe('setAppSetting', () => {
	it('saves under APP_SETTING, where getAppSetting reads it', () => {
		setAppSetting({
			themeMode: 'dark',
			visualStyle: 'modern',
			typing: {
				errorMode: 'strict',
				typography: 'exact',
				lineBreaks: 'space',
				paragraphsPerRun: 4,
				lengthBand: 'long',
				drillMode: 'time',
				drillChunks: 100,
				drillSeconds: 120,
				practiceMode: 'words',
				practiceWords: 100,
				practiceSeconds: 120,
				caretStyle: 'block',
				smoothCaret: false,
				showLiveWpm: false,
				showLiveAccuracy: true,
				visibleLines: 5,
				fontSize: 'xl',
				font: 'plex-mono',
			},
		});

		const saved = {
			themeMode: 'dark',
			visualStyle: 'modern',
			typing: {
				errorMode: 'strict',
				typography: 'exact',
				lineBreaks: 'space',
				paragraphsPerRun: 4,
				lengthBand: 'long',
				drillMode: 'time',
				drillChunks: 100,
				drillSeconds: 120,
				practiceMode: 'words',
				practiceWords: 100,
				practiceSeconds: 120,
				caretStyle: 'block',
				smoothCaret: false,
				showLiveWpm: false,
				showLiveAccuracy: true,
				visibleLines: 5,
				fontSize: 'xl',
				font: 'plex-mono',
			},
		};
		expect(JSON.parse(localStorage.getItem(APP_SETTING)!)).toEqual(saved);
		expect(getAppSetting()).toEqual(saved);
	});

	it('logs instead of throwing when storage is full', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Storage full', 'QuotaExceededError');
		});

		expect(() =>
			setAppSetting({
				themeMode: 'dark',
				visualStyle: 'classic',
				typing: {
					errorMode: 'lenient',
					typography: 'relaxed',
					lineBreaks: 'enter',
					paragraphsPerRun: 1,
					lengthBand: 'any',
					drillMode: 'written',
					drillChunks: 25,
					drillSeconds: 30,
					practiceMode: 'whole',
					practiceWords: 25,
					practiceSeconds: 30,
					caretStyle: 'line',
					smoothCaret: true,
					showLiveWpm: true,
					showLiveAccuracy: false,
					visibleLines: 3,
					fontSize: 'lg',
					font: 'style',
				},
			})
		).not.toThrow();
		expect(console.error).toHaveBeenCalled();
	});
});
