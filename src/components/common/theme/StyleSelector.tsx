import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSettings } from '@/hooks/useAppSettings';
import { cn } from '@/lib/utils';
import type { VisualStyle } from '@/types/localStorageTypes';

interface StyleSelectorProps {
	className?: string;
}

// `as const` keeps the label keys as literals, which the typed t() requires
const STYLES = [
	{ style: 'classic', labelKey: 'THEME.CLASSIC' },
	{ style: 'modern', labelKey: 'THEME.MODERN' },
] as const satisfies readonly { style: VisualStyle; labelKey: string }[];

/**
 * The visual style, Classic or Modern (plan 3.1): a "Style" label and two
 * buttons, the current one pressed (`aria-pressed`) and marked the way the
 * style marks a current item (underlined in Classic, bold in Modern).
 * Choosing one saves it and shows it at once; the theme (light, dark) stays
 * as it is. Placed in the mobile menu, on the account page and in the
 * footer, not in the desktop header: a visitor chooses once (owner, plan
 * 3.4).
 *
 * @param props.className - Extra classes for the whole row, merged last.
 * @returns The label and the two buttons, as one named group.
 */
export function StyleSelector({ className }: StyleSelectorProps) {
	const { t } = useTranslation();
	const { appSetting, setVisualStyle } = useAppSettings();
	// several can be on screen at once (the footer and the account page, or
	// the menu): one id each
	const labelId = useId();

	return (
		<div
			role="group"
			aria-labelledby={labelId}
			className={cn('flex items-center gap-4', className)}
		>
			<span id={labelId}>{t('THEME.STYLE')}</span>
			{/* font-medium here, not on each button: the chosen one inherits it
			    in Classic (current-item sets the weight only in Modern) */}
			<div className="flex items-center gap-1 rounded-lg bg-muted p-1 font-medium">
				{STYLES.map(({ style, labelKey }) => {
					const selected = appSetting.visualStyle === style;
					return (
						<button
							key={style}
							type="button"
							onClick={() => setVisualStyle(style)}
							aria-pressed={selected}
							className={cn(
								'rounded-md px-3 py-1.5 text-sm transition-colors',
								// current-item: underlined or bold, so the choice shows
								// by more than its background (1.4:1 in dark Modern)
								selected
									? 'current-item bg-control-active text-foreground shadow-sm'
									: // not muted-foreground: on bg-muted it is under 4.5:1
										'cursor-pointer text-foreground-secondary hover:text-foreground'
							)}
						>
							{t(labelKey)}
						</button>
					);
				})}
			</div>
		</div>
	);
}
