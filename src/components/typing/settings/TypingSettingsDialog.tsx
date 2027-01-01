import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuSettings } from 'react-icons/lu';

import { SegmentedChoice } from '@/components/common/form/SegmentedChoice';
import { SelectChoice } from '@/components/common/form/SelectChoice';
import { Button } from '@/components/ui/Button';
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from '@/components/ui/Dialog';
import {
	STYLE_FONT_NAME,
	TYPING_FONT_CLASS,
	TYPING_FONT_NAME,
} from '@/constants/typingFonts';
import { useAppSettings } from '@/hooks/useAppSettings';
import { cn } from '@/lib/utils';
import type { LengthChoice, ParagraphCount } from '@/types/localStorageTypes';

/** The paragraph counts offered (plan 11e), as the setting holds them. */
const PARAGRAPH_COUNTS: readonly ParagraphCount[] = [1, 2, 3, 4];

/**
 * The lengths offered for quotes and passages (plan 12.5d), in order, with
 * their names and limits (each kind's own: `LENGTH_SHORT_HINT`).
 */
const LENGTH_CHOICES = [
	{ value: 'any', label: 'TYPING.LENGTH_ANY', hint: 'TYPING.LENGTH_ANY_HINT' },
	{
		value: 'short',
		label: 'TYPING.LENGTH_SHORT',
		hint: 'TYPING.LENGTH_SHORT_HINT',
	},
	{
		value: 'medium',
		label: 'TYPING.LENGTH_MEDIUM',
		hint: 'TYPING.LENGTH_MEDIUM_HINT',
	},
	{
		value: 'long',
		label: 'TYPING.LENGTH_LONG',
		hint: 'TYPING.LENGTH_LONG_HINT',
	},
] as const satisfies readonly {
	value: LengthChoice;
	label: string;
	hint: string;
}[];

interface KeysProps {
	/** The keys pressed together, by their names on the keyboard. */
	keys: readonly string[];
}

/**
 * Keys pressed together, each drawn as a key: `Alt + Backspace`. A key's
 * name never breaks inside its box (French "Retour arrière" did at 320 px).
 *
 * @param props - The keys' names.
 * @returns The keys, with a `+` between them.
 */
function Keys({ keys }: KeysProps) {
	return keys.map((key, index) => (
		<span key={key}>
			{index > 0 && ' + '}
			<kbd className="rounded-sm border border-border bg-muted px-1.5 py-0.5 text-xs whitespace-nowrap text-foreground">
				{key}
			</kbd>
		</span>
	));
}

/**
 * The typing settings (plan 10a): a gear at the right end of the row of
 * choices, in the header's bar since 0.7.1 (owner, 10a: the settings do
 * another job than Restart, which is under the text with New Text or Next,
 * 0.7.1; the row holds the kind and the search on its left: `TextChoices`,
 * 11g-3), opening a dialog. **Since 12.10 it shows the general settings
 * first, the rest behind "Advanced settings"** (owner: "right now its very
 * big and daunting as theres so many settings that users might not care
 * about or won't adjust"; Claude's judgement, as asked: general are those
 * for every kind of text that change how typing feels): Mistakes (10b),
 * the text size (10f, 12.9) and the live speed (10e), each a
 * `SegmentedChoice` saved at once (owner, 10b: 2a, no Save button, as the
 * theme). Advanced, shown and hidden in place: the rest of the accuracy
 * settings (punctuation and accents, line ends), the rest of the display
 * ones (the caret's look and motion, 10d; the live accuracy, 10e; the
 * lines, 10f; the font, a `SelectChoice` dropdown, 10g), all applied at
 * once, never a new run; then the paragraphs an article's run takes (11e,
 * a new run on a change), the length of quotes and passages (12.5d: the
 * next random one's, never a new run), then the keyboard shortcuts (10a:
 * Esc, Backspace and a word's; Tab then Enter to Restart until 12.9, owner:
 * "we don't need tab then enter as a shortcut"). An accuracy change
 * starts a new run: the home page passes the saved settings to the run, which
 * restarts on new ones (9.3f), mid-run too, without asking (owner, 10c: 1).
 *
 * The gear has no visible word: its name is for screen readers, and the
 * same words are its tooltip, as for the theme button. While the dialog is
 * open, letters stay in it (`useTypeToFocus` leaves a dialog alone), and
 * Esc closes it without restarting the run (Esc restarts only from the
 * typing field); focus then goes back to the gear, and the next letter
 * typed goes to the text.
 *
 * @returns The gear and its dialog.
 */
export default function TypingSettingsDialog() {
	const { t } = useTranslation();
	const { appSetting, updateTyping } = useAppSettings();
	const { typing } = appSetting;
	const accuracyId = useId();
	const articlesId = useId();
	const lengthsId = useId();
	const displayId = useId();
	// the advanced settings shown or not: closed at first, then as left
	// while the page stays (the gear outlives the dialog)
	const [advanced, setAdvanced] = useState(false);
	const advancedId = useId();
	// read as the dialog draws: it's drawn afresh each time it opens
	const reducedMotion = window.matchMedia(
		'(prefers-reduced-motion: reduce)'
	).matches;
	const shortcutsId = useId();
	const name = t('TYPING.SETTINGS');
	const backspace = t('TYPING.KEY_BACKSPACE');

	return (
		<Dialog>
			<DialogTrigger
				aria-label={name}
				title={name}
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						className="text-muted-foreground"
					/>
				}
			>
				<LuSettings aria-hidden="true" className="size-5" />
			</DialogTrigger>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{name}</DialogTitle>
				</DialogHeader>
				{/* the general settings: those for every kind of text that change
				    how typing feels, the accuracy's and then the display's (owner,
				    12.10: "the general settings that users most likely will want to
				    adjust can show as the default dialog"); the rest under Advanced
				    settings, below */}
				<div className="space-y-5 px-6 pb-6">
					<SegmentedChoice
						label={t('TYPING.SETTING_ERROR_MODE')}
						value={typing.errorMode}
						onChange={(errorMode) => updateTyping({ errorMode })}
						options={[
							{
								value: 'lenient',
								label: t('TYPING.ERROR_LENIENT'),
								description: t('TYPING.ERROR_LENIENT_HINT'),
							},
							{
								value: 'strict',
								label: t('TYPING.ERROR_STRICT'),
								description: t('TYPING.ERROR_STRICT_HINT'),
							},
						]}
					/>
					{/* the text size: adjusted more often than the rest (owner, 12.9) */}
					<SegmentedChoice
						label={t('TYPING.SETTING_FONT_SIZE')}
						value={typing.fontSize}
						onChange={(fontSize) => updateTyping({ fontSize })}
						options={[
							{
								value: 'md',
								label: t('TYPING.SIZE_MD'),
								description: t('TYPING.SIZE_MD_HINT'),
							},
							{
								value: 'lg',
								label: t('TYPING.SIZE_LG'),
								description: t('TYPING.SIZE_LG_HINT'),
							},
							{
								value: 'xl',
								label: t('TYPING.SIZE_XL'),
								description: t('TYPING.SIZE_XL_HINT'),
							},
						]}
					/>
					<SegmentedChoice
						label={t('TYPING.SETTING_LIVE_SPEED')}
						value={typing.showLiveWpm ? 'on' : 'off'}
						onChange={(choice) =>
							updateTyping({ showLiveWpm: choice === 'on' })
						}
						options={[
							{
								value: 'on',
								label: t('TYPING.SETTING_ON'),
								description: t('TYPING.LIVE_SPEED_ON_HINT'),
							},
							{
								value: 'off',
								label: t('TYPING.SETTING_OFF'),
								description: t('TYPING.LIVE_SPEED_OFF_HINT'),
							},
						]}
					/>
				</div>
				{/* everything else, for those who like to tune it (owner, 12.10:
				    "an advanced setting where it will show everything for the tech
				    savy people"): shown and hidden in place, `hidden` while closed,
				    so nothing in it can hold focus as it goes (12.8's F8); open or
				    closed as left while the page stays */}
				<div className="border-t border-border-subtle px-6 py-4">
					<button
						type="button"
						aria-expanded={advanced}
						aria-controls={advancedId}
						onClick={() => setAdvanced(!advanced)}
						className="inline-flex cursor-pointer items-center gap-1 text-sm text-brand hover:underline"
					>
						{t('TYPING.SETTINGS_ADVANCED')}
						<LuChevronDown
							aria-hidden="true"
							className={cn('size-4', advanced && 'rotate-180')}
						/>
					</button>
				</div>
				<div id={advancedId} hidden={!advanced}>
					<section
						aria-labelledby={accuracyId}
						className="border-t border-border-subtle p-6"
					>
						<h3
							id={accuracyId}
							className="label-size label-case label-tracking font-semibold text-foreground"
						>
							{t('TYPING.SETTING_ACCURACY')}
						</h3>
						<div className="mt-4 space-y-5">
							<SegmentedChoice
								label={t('TYPING.SETTING_TYPOGRAPHY')}
								value={typing.typography}
								onChange={(typography) => updateTyping({ typography })}
								options={[
									{
										value: 'relaxed',
										label: t('TYPING.TYPOGRAPHY_RELAXED'),
										description: t('TYPING.TYPOGRAPHY_RELAXED_HINT'),
									},
									{
										value: 'exact',
										label: t('TYPING.TYPOGRAPHY_EXACT'),
										description: t('TYPING.TYPOGRAPHY_EXACT_HINT'),
									},
								]}
							/>
							<SegmentedChoice
								label={t('TYPING.SETTING_LINE_BREAKS')}
								value={typing.lineBreaks}
								onChange={(lineBreaks) => updateTyping({ lineBreaks })}
								options={[
									{
										value: 'enter',
										label: t('TYPING.BREAKS_ENTER'),
										description: t('TYPING.BREAKS_ENTER_HINT'),
									},
									{
										value: 'space',
										label: t('TYPING.BREAKS_SPACE'),
										description: t('TYPING.BREAKS_SPACE_HINT'),
									},
								]}
							/>
						</div>
					</section>
					{/* the display settings (10d): they apply at once and never
					    start a new run; right under Accuracy since 12.9 (owner:
					    "lets move DISPLAY up, and put it under ACCURACY") */}
					<section
						aria-labelledby={displayId}
						className="border-t border-border-subtle p-6"
					>
						<h3
							id={displayId}
							className="label-size label-case label-tracking font-semibold text-foreground"
						>
							{t('TYPING.SETTING_DISPLAY')}
						</h3>
						<div className="mt-4 space-y-5">
							<SegmentedChoice
								label={t('TYPING.SETTING_CARET')}
								value={typing.caretStyle}
								onChange={(caretStyle) => updateTyping({ caretStyle })}
								options={[
									{
										value: 'line',
										label: t('TYPING.CARET_LINE'),
										description: t('TYPING.CARET_LINE_HINT'),
									},
									{
										value: 'block',
										label: t('TYPING.CARET_BLOCK'),
										description: t('TYPING.CARET_BLOCK_HINT'),
									},
									{
										value: 'underline',
										label: t('TYPING.CARET_UNDERLINE'),
										description: t('TYPING.CARET_UNDERLINE_HINT'),
									},
								]}
							/>
							{/* on or off as two segments, like every row (owner,
							    10d: 3a, left to Claude) */}
							<SegmentedChoice
								label={t('TYPING.SETTING_SMOOTH_CARET')}
								value={typing.smoothCaret ? 'on' : 'off'}
								onChange={(choice) =>
									updateTyping({ smoothCaret: choice === 'on' })
								}
								options={[
									{
										value: 'on',
										label: t('TYPING.SETTING_ON'),
										// the device's setting wins: say so where it shows
										description: reducedMotion
											? t('TYPING.SMOOTH_REDUCED_MOTION')
											: t('TYPING.SMOOTH_ON_HINT'),
									},
									{
										value: 'off',
										label: t('TYPING.SETTING_OFF'),
										description: t('TYPING.SMOOTH_OFF_HINT'),
									},
								]}
							/>
							<SegmentedChoice
								label={t('TYPING.SETTING_LIVE_ACCURACY')}
								value={typing.showLiveAccuracy ? 'on' : 'off'}
								onChange={(choice) =>
									updateTyping({ showLiveAccuracy: choice === 'on' })
								}
								options={[
									{
										value: 'on',
										label: t('TYPING.SETTING_ON'),
										description: t('TYPING.LIVE_ACCURACY_ON_HINT'),
									},
									{
										value: 'off',
										label: t('TYPING.SETTING_OFF'),
										description: t('TYPING.LIVE_ACCURACY_OFF_HINT'),
									},
								]}
							/>
							{/* 10f: the window's lines (the text's size: in the general
							    part) */}
							<SegmentedChoice
								label={t('TYPING.SETTING_LINES')}
								value={String(typing.visibleLines)}
								onChange={(lines) =>
									updateTyping({ visibleLines: lines === '5' ? 5 : 3 })
								}
								options={[
									{
										value: '3',
										label: t('TYPING.LINES_3'),
										description: t('TYPING.LINES_3_HINT'),
									},
									{
										value: '5',
										label: t('TYPING.LINES_5'),
										description: t('TYPING.LINES_5_HINT'),
									},
								]}
							/>
							{/* 10g: a dropdown, as more fonts will join (owner), each
							    by its name: the style's own first, named for the
							    style shown (Tinos or Figtree), never "Default"; one
							    explanation for the row, and the chosen font's name
							    shown in that font (owner) */}
							<SelectChoice
								label={t('TYPING.SETTING_FONT')}
								description={t('TYPING.FONT_HINT')}
								value={typing.font}
								onChange={(font) => updateTyping({ font })}
								options={[
									{
										value: 'style',
										label: STYLE_FONT_NAME[appSetting.visualStyle],
										className: TYPING_FONT_CLASS.style,
									},
									{
										value: 'plex-mono',
										label: TYPING_FONT_NAME['plex-mono'],
										className: TYPING_FONT_CLASS['plex-mono'],
									},
								]}
							/>
						</div>
					</section>
					{/* how much of an article a run takes (11e): it chooses the
					    text, so a change starts a new run */}
					<section
						aria-labelledby={articlesId}
						className="border-t border-border-subtle p-6"
					>
						<h3
							id={articlesId}
							className="label-size label-case label-tracking font-semibold text-foreground"
						>
							{t('TYPING.SETTING_ARTICLES')}
						</h3>
						<div className="mt-4 space-y-5">
							<SegmentedChoice
								label={t('TYPING.SETTING_PARAGRAPHS')}
								value={String(typing.paragraphsPerRun)}
								onChange={(count) =>
									updateTyping({
										paragraphsPerRun:
											PARAGRAPH_COUNTS.find((n) => String(n) === count) ?? 1,
									})
								}
								options={[
									{
										value: '1',
										label: t('TYPING.PARAGRAPHS_1'),
										description: t('TYPING.PARAGRAPHS_1_HINT'),
									},
									{
										value: '2',
										label: t('TYPING.PARAGRAPHS_2'),
										description: t('TYPING.PARAGRAPHS_2_HINT'),
									},
									{
										value: '3',
										label: t('TYPING.PARAGRAPHS_3'),
										description: t('TYPING.PARAGRAPHS_3_HINT'),
									},
									{
										value: '4',
										label: t('TYPING.PARAGRAPHS_4'),
										description: t('TYPING.PARAGRAPHS_4_HINT'),
									},
								]}
							/>
						</div>
					</section>
					{/* the length of quotes and passages (12.5d; owner: 1a, here):
					    it chooses the next random one, never the text on screen
					    (2b), so it starts no new run */}
					<section
						aria-labelledby={lengthsId}
						className="border-t border-border-subtle p-6"
					>
						<h3
							id={lengthsId}
							className="label-size label-case label-tracking font-semibold text-foreground"
						>
							{t('TYPING.SETTING_LENGTHS')}
						</h3>
						<div className="mt-4 space-y-5">
							<SegmentedChoice
								label={t('TYPING.SETTING_LENGTH')}
								value={typing.lengthBand}
								onChange={(lengthBand) => updateTyping({ lengthBand })}
								options={LENGTH_CHOICES.map(({ value, label, hint }) => ({
									value,
									label: t(label),
									description: t(hint),
								}))}
							/>
						</div>
					</section>
					{/* a line between the settings and the shortcuts; the panel's
					    own width decides their layout (@container) */}
					<section
						aria-labelledby={shortcutsId}
						className="@container border-t border-border-subtle p-6"
					>
						<h3
							id={shortcutsId}
							className="label-size label-case label-tracking font-semibold text-foreground"
						>
							{t('TYPING.SHORTCUTS')}
						</h3>
						{/* each shortcut: its keys, then what they do: in two columns
						    where the panel has room (18rem, from a 360 px phone: owner,
						    10g), one under the other where it hasn't (320 px); each
						    pair's div gives way to the grid there (`contents`) */}
						<dl className="mt-3 space-y-4 text-foreground-secondary @2xs:grid @2xs:grid-cols-[auto_1fr] @2xs:items-baseline @2xs:gap-x-6 @2xs:gap-y-3 @2xs:space-y-0">
							<div className="@2xs:contents">
								<dt>
									<Keys keys={[t('TYPING.KEY_ESC')]} />
								</dt>
								<dd className="mt-1 @2xs:mt-0">
									{t('TYPING.SHORTCUT_RESTART')}
								</dd>
							</div>
							<div className="@2xs:contents">
								<dt>
									<Keys keys={[backspace]} />
								</dt>
								<dd className="mt-1 @2xs:mt-0">
									{t('TYPING.SHORTCUT_DELETE_CHARACTER')}
								</dd>
							</div>
							<div className="@2xs:contents">
								<dt>
									<Keys keys={[t('TYPING.KEY_ALT'), backspace]} />
								</dt>
								<dd className="mt-1 @2xs:mt-0">
									<span className="block">
										{t('TYPING.SHORTCUT_DELETE_WORD')}
									</span>
									{/* a Mac's Alt key is called Option: with the
									    description, where a line can wrap, so the keys'
									    column stays as narrow as its widest keys */}
									<span className="mt-1 block text-muted-foreground">
										<Keys keys={[t('TYPING.KEY_OPTION'), backspace]} />{' '}
										{t('TYPING.SHORTCUT_ON_MAC')}
									</span>
								</dd>
							</div>
						</dl>
					</section>
				</div>
			</DialogContent>
		</Dialog>
	);
}
