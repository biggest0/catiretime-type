import { useTranslation } from 'react-i18next';

import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';
import { useAppSettings } from '@/hooks/useAppSettings';
import type { ParagraphCount } from '@/types/localStorageTypes';

/** The counts offered, as the settings offered them (11e). */
const PARAGRAPH_COUNTS: readonly ParagraphCount[] = [1, 2, 3, 4];

/**
 * News' own choice in the typing toolbar (owner, 12.13: "if news is
 * selected, it should have another selection bar there that lets users pick
 * 1 2 3 4 paragraphs"): how many paragraphs an article's run takes, the
 * saved setting (`paragraphsPerRun`, 11e), shown while closed and pressed
 * once open; a count chosen is saved at once, and the home page's run starts
 * again with it (the count chooses the text, 11e).
 *
 * @returns The paragraphs' group.
 */
export default function ParagraphsChoice() {
	const { t } = useTranslation();
	const { appSetting, updateTyping } = useAppSettings();

	return (
		<ToolbarChoice
			label={t('TYPING.SETTING_PARAGRAPHS')}
			options={[
				{ value: '1', label: t('TYPING.PARAGRAPHS_1') },
				{ value: '2', label: t('TYPING.PARAGRAPHS_2') },
				{ value: '3', label: t('TYPING.PARAGRAPHS_3') },
				{ value: '4', label: t('TYPING.PARAGRAPHS_4') },
			]}
			value={String(appSetting.typing.paragraphsPerRun)}
			onChoose={(count) =>
				updateTyping({
					// the count pressed, found among those offered: a number, no cast
					paragraphsPerRun:
						PARAGRAPH_COUNTS.find((n) => String(n) === count) ?? 1,
				})
			}
		/>
	);
}
