import { useTranslation } from 'react-i18next';

import { PressedChoice } from '@/components/common/form/PressedChoice';
import { useLanguage } from '@/hooks/useLanguage';
import { useLanguageSwitch } from '@/hooks/useLanguageSwitch';
import { LANGUAGES } from '@/i18n/languages';

interface LanguageSwitcherMobileProps {
	className?: string;
}

/**
 * The menu's language row: a "Language" label and a button per language,
 * each named in its own language (its `lang`), the current one pressed and
 * marked as a current item, drawn as the style row is (`PressedChoice`;
 * owner, 12.8: "the language and style are very similar in usage, but
 * visually displayed differently, lets make it consistent"). Choosing one
 * switches the UI language, which i18next saves (`useLanguageSwitch`: on a
 * page with an address per language, it moves to that language's address
 * too), and focus stays on it.
 *
 * Until 12.8 "Language" unfolded the languages beside it, and folded them
 * away once one was chosen: the folded list was `inert` (K40), and the
 * button focused in it lost focus to the page (F8), its box clipping the
 * focus ring to its sides.
 *
 * @param props.className - Extra classes for the whole row, merged last.
 * @returns The language row.
 */
export function LanguageSwitcherMobile({
	className,
}: LanguageSwitcherMobileProps) {
	const { t } = useTranslation();
	const language = useLanguage();
	const switchLanguage = useLanguageSwitch();

	return (
		<PressedChoice
			label={t('COMMON.LANGUAGE')}
			options={LANGUAGES.map(({ code, name }) => ({
				value: code,
				label: name,
				lang: code,
			}))}
			value={language}
			onChoose={switchLanguage}
			className={className}
		/>
	);
}
