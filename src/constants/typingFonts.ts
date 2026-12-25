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

/**
 * Each typing font's class (plan 10g): the style's own text font
 * (`font-typing`), or one the visitor chooses (its `--font-*` in
 * index.css). The text is drawn in it, and the settings' dropdown shows
 * the chosen font's name in it (owner, 10g). A new font is a line here.
 */
export const TYPING_FONT_CLASS: Record<TypingFont, string> = {
	style: 'font-typing',
	'plex-mono': 'font-plex-mono',
};
