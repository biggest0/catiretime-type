import type { Language } from '@/i18n/types';
import type { TextSegment } from '@/types/typingTypes';

/**
 * The home page's text until the texts come from the backend (plan 9.3d,
 * Phase 11): one per language, written for this repo (never an excerpt of
 * a published work), two paragraphs, about a minute at 45 words a minute.
 * Curly apostrophes (`’`), as printed texts have them: relaxed typography
 * accepts the `'` key for them (8.3).
 *
 * A language without its text is a type error. Module-level arrays, so
 * `useTypingSession` sees the same text at every render (a new array would
 * start a new run).
 */
export const SAMPLE_TEXT: Record<Language, readonly TextSegment[]> = {
	en: [
		{
			text: 'Every morning, the cat on the third floor waits by the window for the baker’s van. Nobody knows why. The baker has never once stopped for it, yet the cat keeps watching, certain that today will be different.',
			breakAfter: 'paragraph',
		},
		{
			text: 'Some would call it hope. The cat calls it a schedule.',
			breakAfter: 'end',
		},
	],
	fr: [
		{
			text: 'Chaque matin, le chat du troisième étage attend à la fenêtre le camion du boulanger. Personne ne sait pourquoi. Le boulanger ne s’est jamais arrêté pour lui, mais le chat continue de guetter, certain qu’aujourd’hui sera différent.',
			breakAfter: 'paragraph',
		},
		{
			text: 'Certains appelleraient ça de l’espoir. Le chat, lui, appelle ça un horaire.',
			breakAfter: 'end',
		},
	],
};
