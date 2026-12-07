import enCommon from '@/i18n/en/common.json';
import frCommon from '@/i18n/fr/common.json';

/**
 * Every translation, by language, then namespace. The app has one: `common`.
 * One entry per language in `LANGUAGES`. Read by `config.ts` (the app's
 * i18next) and by the build, which writes each language's page from it
 * (`src/utils/seo/languagePages.ts`); its own module so the build can read
 * the texts without starting i18next.
 */
export const resources = {
	en: { common: enCommon },
	fr: { common: frCommon },
} as const;
