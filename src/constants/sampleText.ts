import type { Language } from '@/i18n/types';
import type { TextSegment } from '@/types/typingTypes';

/**
 * The home page's own texts, the backup texts (plan 9.3d, 11e): two per
 * language, typed on a bare address (the first), and after an article
 * once the address's articles run out, "Next" going from one to the other
 * and back (owner, 11e: "another backup type text and it'll just loop
 * through the 2 for now"), until the backend's random articles (11g).
 * Written for this repo, never an excerpt of a published work: two
 * paragraphs each, about a minute at 45 words a minute. Curly apostrophes
 * (`’`), as printed texts have them: relaxed typography accepts the `'`
 * key for them (8.3).
 *
 * A language without its texts is a type error. Module-level arrays, so
 * `useTypingSession` sees the same text at every render (a new array would
 * start a new run).
 */
export const SAMPLE_TEXTS: Record<
	Language,
	readonly (readonly TextSegment[])[]
> = {
	en: [
		[
			{
				text: 'Every morning, the cat on the third floor waits by the window for the baker’s van. Nobody knows why. The baker has never once stopped for it, yet the cat keeps watching, certain that today will be different.',
				breakAfter: 'paragraph',
			},
			{
				text: 'Some would call it hope. The cat calls it a schedule.',
				breakAfter: 'end',
			},
		],
		[
			{
				text: 'The cat on the third floor has learned to open the kitchen drawer. It does so only at night, slowly, one paw at a time, and never takes anything. In the morning the drawer is open and the spoons are exactly where they were.',
				breakAfter: 'paragraph',
			},
			{
				text: 'Nobody has asked the cat why. It wouldn’t say anyway.',
				breakAfter: 'end',
			},
		],
	],
	fr: [
		[
			{
				text: 'Chaque matin, le chat du troisième étage attend à la fenêtre le camion du boulanger. Personne ne sait pourquoi. Le boulanger ne s’est jamais arrêté pour lui, mais le chat continue de guetter, certain qu’aujourd’hui sera différent.',
				breakAfter: 'paragraph',
			},
			{
				text: 'Certains appelleraient ça de l’espoir. Le chat, lui, appelle ça un horaire.',
				breakAfter: 'end',
			},
		],
		[
			{
				text: 'Le chat du troisième étage a appris à ouvrir le tiroir de la cuisine. Il ne le fait que la nuit, lentement, une patte à la fois, et ne prend jamais rien. Le matin, le tiroir est ouvert et les cuillères sont exactement là où elles étaient.',
				breakAfter: 'paragraph',
			},
			{
				text: 'Personne n’a demandé au chat pourquoi. De toute façon, il ne le dirait pas.',
				breakAfter: 'end',
			},
		],
	],
};
