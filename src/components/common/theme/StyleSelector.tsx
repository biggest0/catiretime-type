import { useTranslation } from 'react-i18next';

import { PressedChoice } from '@/components/common/form/PressedChoice';
import { useAppSettings } from '@/hooks/useAppSettings';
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
 * as it is. Drawn by `PressedChoice`, as the menu's language row is (12.8).
 * Placed in the menu and on the account page (the footer's until 12.5j-3),
 * not in the header's rows: a visitor chooses once (owner, plan 3.4).
 *
 * @param props.className - Extra classes for the whole row, merged last.
 * @returns The label and the two buttons, as one named group.
 */
export function StyleSelector({ className }: StyleSelectorProps) {
	const { t } = useTranslation();
	const { appSetting, setVisualStyle } = useAppSettings();

	return (
		<PressedChoice
			label={t('THEME.STYLE')}
			options={STYLES.map(({ style, labelKey }) => ({
				value: style,
				label: t(labelKey),
			}))}
			value={appSetting.visualStyle}
			onChoose={setVisualStyle}
			className={className}
		/>
	);
}
