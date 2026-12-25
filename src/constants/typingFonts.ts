import type { TypingFont, VisualStyle } from '@/types/localStorageTypes';

/**
 * Each visual style's text font, by its name (plan 10g): the typing font's
 * first option, `style`, shows it (owner: the font's own name, never
 * "Default"). Keep it the family `--typeface-body` sets in index.css
 * (`e2e/typing.spec.ts` compares them). Names are never translated.
 */
export const STYLE_FONT_NAME: Record<VisualStyle, string> = {
	classic: 'Tinos',
	modern: 'Figtree',
};

/**
 * The typing fonts a visitor can choose besides the style's, by name
 * (plan 10g; owner: more will join, so the choice is a dropdown). A
 * `TypingFont` value without its name here is a type error.
 */
export const TYPING_FONT_NAME: Record<Exclude<TypingFont, 'style'>, string> = {
	'plex-mono': 'IBM Plex Mono',
};
