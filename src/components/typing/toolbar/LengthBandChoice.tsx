import { useTranslation } from 'react-i18next';
import { type To, useNavigate } from 'react-router-dom';

import ToolbarChoice from '@/components/typing/toolbar/ToolbarChoice';
import { useAppSettings } from '@/hooks/useAppSettings';
import type { LengthChoice } from '@/types/localStorageTypes';
import { IN_PAGE_NAVIGATION } from '@/utils/a11y/inPageNavigation';

interface LengthBandChoiceProps {
	/** New Text's address: a random text of the kind shown, the search kept. */
	newText: To;
}

/**
 * The length of quotes, prose and poems in the typing toolbar (owner,
 * 12.13: "If quotes, prose, poems are selected a selection of all, short,
 * medium, long"): the saved setting (`lengthBand`, 12.5d), Any, Short,
 * Medium or Long. **A length picked brings a new text of it at once**
 * (owner, 12.13: "A new text at once"; the settings' row, until 12.13d,
 * chooses the next one only, 12.5d: 2b): saved, then New Text's address, a
 * new entry (Back returns to the text), the page's own change
 * (`IN_PAGE_NAVIGATION`: focus stays on the choice, the page doesn't
 * scroll), where the random text is asked for with the length. The length
 * already chosen, picked again, only closes it. Not named
 * `LengthChoice`: that is the setting's type.
 *
 * @param props.newText - New Text's address, gone to once a length is
 *   picked.
 * @returns The lengths' group.
 */
export default function LengthBandChoice({ newText }: LengthBandChoiceProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { appSetting, updateTyping } = useAppSettings();
	const chosen = appSetting.typing.lengthBand;

	return (
		<ToolbarChoice<LengthChoice>
			label={t('TYPING.SETTING_LENGTH')}
			options={[
				{ value: 'any', label: t('TYPING.LENGTH_ANY') },
				{ value: 'short', label: t('TYPING.LENGTH_SHORT') },
				{ value: 'medium', label: t('TYPING.LENGTH_MEDIUM') },
				{ value: 'long', label: t('TYPING.LENGTH_LONG') },
			]}
			value={chosen}
			onChoose={(lengthBand) => {
				if (lengthBand === chosen) return;
				updateTyping({ lengthBand });
				navigate(newText, { state: IN_PAGE_NAVIGATION });
			}}
		/>
	);
}
