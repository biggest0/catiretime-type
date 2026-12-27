import type { Language } from '@/i18n/types';
import type { TextSegment } from '@/types/typingTypes';

/** One of the Practice texts, in every language (plan 11g). */
export interface PracticeText {
	/**
	 * Its number in the address (`/?kind=practice&id=7`): never changed or
	 * reused, so a shared link or a reload keeps its text.
	 */
	id: number;
	/** The text in each language; a language without it is a type error. */
	segments: Record<Language, readonly TextSegment[]>;
}

/**
 * A text of two paragraphs as its segments: a paragraph break between
 * them, the end after the second.
 *
 * @param first - The first paragraph.
 * @param second - The second.
 * @returns The segments, e.g. `[{ text: first, breakAfter: 'paragraph' }, …]`.
 */
function twoParagraphs(first: string, second: string): readonly TextSegment[] {
	return [
		{ text: first, breakAfter: 'paragraph' },
		{ text: second, breakAfter: 'end' },
	];
}

/**
 * The Practice texts (plan 11g): built into the app, so they're there at
 * once and when the backend is down (owner: "20 of these that exist on the
 * frontend incase server is ever down or user just wants instant type
 * practice"). Each is in English and French, two paragraphs, about a
 * minute at 45 words a minute (46 to 63 words), written for this repo,
 * never an excerpt of a published work: some about the cat on the third
 * floor (the first two, from 11e), some everyday scenes (owner: "lets have
 * some variety"), with numbers, quotes, a question or a colon here and
 * there, so a run meets more than letters. Curly apostrophes and quotes,
 * as printed texts have them (relaxed typography takes the plain keys for
 * them: 8.3); the French spaced as Quebec's OQLF does it, a no-break space
 * before `:` and inside « », and in `7 h 15`, `250 ml`, `M. Okafor`.
 *
 * A new text takes the next number, at the end; a number is never reused.
 * Module-level arrays, so `useTypingSession` sees the same text at every
 * render (a new array would start a new run).
 */
export const PRACTICE_TEXTS: readonly PracticeText[] = [
	{
		id: 1,
		segments: {
			en: twoParagraphs(
				'Every morning, the cat on the third floor waits by the window for the baker’s van. Nobody knows why. The baker has never once stopped for it, yet the cat keeps watching, certain that today will be different.',
				'Some would call it hope. The cat calls it a schedule.'
			),
			fr: twoParagraphs(
				'Chaque matin, le chat du troisième étage attend à la fenêtre le camion du boulanger. Personne ne sait pourquoi. Le boulanger ne s’est jamais arrêté pour lui, mais le chat continue de guetter, certain qu’aujourd’hui sera différent.',
				'Certains appelleraient ça de l’espoir. Le chat, lui, appelle ça un horaire.'
			),
		},
	},
	{
		id: 2,
		segments: {
			en: twoParagraphs(
				'The cat on the third floor has learned to open the kitchen drawer. It does so only at night, slowly, one paw at a time, and never takes anything. In the morning the drawer is open and the spoons are exactly where they were.',
				'Nobody has asked the cat why. It wouldn’t say anyway.'
			),
			fr: twoParagraphs(
				'Le chat du troisième étage a appris à ouvrir le tiroir de la cuisine. Il ne le fait que la nuit, lentement, une patte à la fois, et ne prend jamais rien. Le matin, le tiroir est ouvert et les cuillères sont exactement là où elles étaient.',
				'Personne n’a demandé au chat pourquoi. De toute façon, il ne le dirait pas.'
			),
		},
	},
	{
		id: 3,
		segments: {
			en: twoParagraphs(
				'When it rains, the cat on the third floor sits under the open umbrella drying in the hall. It is the only time an umbrella is useful indoors, and the cat seems to know it. Nobody closes the umbrella until the cat has finished its nap.',
				'The rain stops long before that.'
			),
			fr: twoParagraphs(
				'Quand il pleut, le chat du troisième étage s’installe sous le parapluie ouvert qui sèche dans l’entrée. C’est le seul moment où un parapluie sert à quelque chose à l’intérieur, et le chat semble le savoir. Personne ne ferme le parapluie avant la fin de sa sieste.',
				'La pluie, elle, s’arrête bien avant.'
			),
		},
	},
	{
		id: 4,
		segments: {
			en: twoParagraphs(
				'The 7:15 bus is never on time, so everyone at the stop arrives at 7:20. On Tuesday it came at 7:14 and left with nobody on board. The driver waved as it went by, looking a little proud.',
				'On Wednesday, the stop was full by seven.'
			),
			fr: twoParagraphs(
				'L’autobus de 7\u00a0h\u00a015 n’est jamais à l’heure, alors tout le monde arrive à l’arrêt à 7\u00a0h\u00a020. Mardi, il est passé à 7\u00a0h\u00a014 et il est reparti sans personne. Le chauffeur a salué en passant, l’air un peu fier.',
				'Mercredi, l’arrêt était plein dès sept heures.'
			),
		},
	},
	{
		id: 5,
		segments: {
			en: twoParagraphs(
				'At the Saturday market, Lina buys three lemons, a loaf of rye, two leeks and whatever the cheese seller says is good this week. She never brings a list. The cheese seller has never been wrong, and Lina has stopped asking how he knows.',
				'This week, he said the blue one.'
			),
			fr: twoParagraphs(
				'Au marché du samedi, Lina achète trois citrons, un pain de seigle, deux poireaux et ce que le fromager lui conseille cette semaine. Elle n’apporte jamais de liste. Le fromager ne s’est jamais trompé, et Lina a cessé de lui demander comment il le sait.',
				'Cette semaine, il a dit le bleu.'
			),
		},
	},
	{
		id: 6,
		segments: {
			en: twoParagraphs(
				'In January, the cat on the third floor moves to the radiator under the kitchen window and stays there until March. It comes down for meals and, now and then, to remind everyone that the radiator is taken.',
				'In April, it acts as if none of this happened.'
			),
			fr: twoParagraphs(
				'En janvier, le chat du troisième étage s’installe sur le calorifère, sous la fenêtre de la cuisine, et y reste jusqu’en mars. Il n’en descend que pour manger et, de temps en temps, pour rappeler à tout le monde que la place est prise.',
				'En avril, il fait comme si de rien n’était.'
			),
		},
	},
	{
		id: 7,
		segments: {
			en: twoParagraphs(
				'In the quiet room of the library, someone dropped a dictionary. Twelve heads turned at once, then turned back, slowly, as if nothing had happened. The dictionary stayed on the floor for a full minute; nobody wanted to make the second noise.',
				'In the end, the librarian picked it up.'
			),
			fr: twoParagraphs(
				'Dans la salle silencieuse de la bibliothèque, quelqu’un a échappé un dictionnaire. Douze têtes se sont tournées d’un coup, puis sont revenues, lentement, comme si rien ne s’était passé. Le dictionnaire est resté par terre une bonne minute; personne ne voulait faire le deuxième bruit.',
				'C’est finalement la bibliothécaire qui l’a ramassé.'
			),
		},
	},
	{
		id: 8,
		segments: {
			en: twoParagraphs(
				'For twelve pancakes, you need 2 eggs, 250 ml of milk, 150 g of flour and a pinch of salt. Whisk it all until smooth, then let it rest for 10 minutes. The first pancake always fails; that is what it is for.',
				'The other eleven are for eating.'
			),
			fr: twoParagraphs(
				'Pour douze crêpes, il faut 2 œufs, 250\u00a0ml de lait, 150\u00a0g de farine et une pincée de sel. Fouettez le tout jusqu’à ce que ce soit lisse, puis laissez reposer 10\u00a0minutes. La première crêpe est toujours ratée; c’est à ça qu’elle sert.',
				'Les onze autres, on les mange.'
			),
		},
	},
	{
		id: 9,
		segments: {
			en: twoParagraphs(
				'The first snow fell on a Sunday. The cat on the third floor followed each flake from the window, its head going up and down, up and down, as if it were counting them. By noon it had given up, and it slept with one eye half open.',
				'Just in case.'
			),
			fr: twoParagraphs(
				'La première neige est tombée un dimanche. Le chat du troisième étage a suivi chaque flocon depuis la fenêtre, la tête qui montait et descendait, montait et descendait, comme s’il les comptait. À midi, il avait abandonné, et il dormait un œil à moitié ouvert.',
				'Au cas où.'
			),
		},
	},
	{
		id: 10,
		segments: {
			en: twoParagraphs(
				'Marc learned to ride a bike at 41. His daughter, who was 7, held the back of the seat and ran beside him three evenings in a row. On the fourth evening she let go without telling him, and he rode all the way to the end of the street.',
				'He still says he knew.'
			),
			fr: twoParagraphs(
				'Marc a appris à faire du vélo à 41\u00a0ans. Sa fille, qui en avait 7, tenait l’arrière de la selle et courait à côté de lui trois soirs de suite. Le quatrième soir, elle l’a lâché sans le lui dire, et il a roulé jusqu’au bout de la rue.',
				'Il dit encore qu’il le savait.'
			),
		},
	},
	{
		id: 11,
		segments: {
			en: twoParagraphs(
				'Every night, the lighthouse keeper writes one line in the log: the date, the wind and the number of ships he has seen. Most nights the number is zero. He writes it anyway, in the same careful hand, because a zero is still something to report.',
				'Last night, it was three.'
			),
			fr: twoParagraphs(
				'Chaque soir, le gardien du phare écrit une ligne dans son journal\u00a0: la date, le vent et le nombre de bateaux qu’il a vus. La plupart des soirs, c’est zéro. Il l’écrit quand même, de la même écriture soignée, parce qu’un zéro, c’est encore quelque chose à signaler.',
				'Hier soir, c’était trois.'
			),
		},
	},
	{
		id: 12,
		segments: {
			en: twoParagraphs(
				'At the laundromat on Rue Saint-Denis, the third machine from the left eats one sock per wash. The whole neighbourhood knows it, and yet that machine is never free. Some say it is the fastest. Others want to see what it takes next.',
				'Nobody has ever found the socks.'
			),
			fr: twoParagraphs(
				'À la buanderie de la rue Saint-Denis, la troisième machine à partir de la gauche mange une chaussette à chaque lavage. Tout le quartier le sait, et pourtant cette machine n’est jamais libre. Certains disent qu’elle est la plus rapide. D’autres veulent voir ce qu’elle prendra la prochaine fois.',
				'Personne n’a jamais retrouvé les chaussettes.'
			),
		},
	},
	{
		id: 13,
		segments: {
			en: twoParagraphs(
				'When the family on the third floor began to pack, the cat inspected every box. It approved of the big ones, sat in the medium ones and ignored the small ones completely. On moving day, it was found asleep in the box marked “kitchen, fragile”.',
				'Nobody argued with the label.'
			),
			fr: twoParagraphs(
				'Quand la famille du troisième étage a commencé à faire ses boîtes, le chat les a toutes inspectées. Il approuvait les grandes, s’asseyait dans les moyennes et ignorait complètement les petites. Le jour du déménagement, on l’a trouvé endormi dans la boîte marquée «\u00a0cuisine, fragile\u00a0».',
				'Personne n’a contesté l’étiquette.'
			),
		},
	},
	{
		id: 14,
		segments: {
			en: twoParagraphs(
				'Every May, Mr. Okafor plants exactly twenty tomato plants along the fence. By August he has far too many tomatoes, so he leaves them in a crate by the gate with a sign: “Take some. Take more.” By evening, the crate is empty.',
				'The sign stays up all year.'
			),
			fr: twoParagraphs(
				'Chaque mois de mai, M.\u00a0Okafor plante exactement vingt plants de tomates le long de la clôture. En août, il a beaucoup trop de tomates, alors il les laisse dans une caisse près de la barrière, avec une affiche\u00a0: «\u00a0Prenez-en. Prenez-en encore.\u00a0» Le soir, la caisse est vide.',
				'L’affiche reste là toute l’année.'
			),
		},
	},
	{
		id: 15,
		segments: {
			en: twoParagraphs(
				'Every Sunday at noon, Nora calls her grandmother in Gaspé. “Have you eaten?” is always the first question, even before hello. Nora has learned to eat a sandwich before she calls, so she can say yes and mean it.',
				'“Good,” says her grandmother. “Now tell me everything.”'
			),
			fr: twoParagraphs(
				'Chaque dimanche à midi, Nora appelle sa grand-mère, en Gaspésie. «\u00a0As-tu mangé?\u00a0» est toujours la première question, avant même bonjour. Nora a appris à manger un sandwich avant d’appeler, pour pouvoir répondre oui sans mentir.',
				'«\u00a0Bon\u00a0», dit sa grand-mère. «\u00a0Maintenant, raconte-moi tout.\u00a0»'
			),
		},
	},
	{
		id: 16,
		segments: {
			en: twoParagraphs(
				'The baker starts work at four, while the street is still dark. Driving past the building, he always notices a cat in a third-floor window, watching him as if he were late. He has never stopped. He worries that if he did, he would disappoint it.',
				'So he waves instead.'
			),
			fr: twoParagraphs(
				'Le boulanger commence à quatre heures, quand la rue est encore sombre. En passant devant l’immeuble, il remarque toujours un chat à une fenêtre du troisième étage, qui le regarde comme s’il était en retard. Il ne s’est jamais arrêté. Il a peur, s’il le faisait, de le décevoir.',
				'Alors il lui fait un signe de la main.'
			),
		},
	},
	{
		id: 17,
		segments: {
			en: twoParagraphs(
				'Two old men play chess in the park every afternoon, from two o’clock until the light goes. They do not talk, and they do not keep score. When a game ends, they set up the pieces again without a word, as if the last game had never been played.',
				'The pigeons keep score for them.'
			),
			fr: twoParagraphs(
				'Deux vieux messieurs jouent aux échecs dans le parc chaque après-midi, de deux heures jusqu’à la tombée du jour. Ils ne parlent pas et ne comptent pas les points. Quand une partie se termine, ils replacent les pièces sans un mot, comme si la précédente n’avait jamais eu lieu.',
				'Les pigeons comptent les points pour eux.'
			),
		},
	},
	{
		id: 18,
		segments: {
			en: twoParagraphs(
				'The cat on the third floor knows the sound of its carrier coming out of the closet. By the time the door is open, it is under the bed, flat as a rug. It is not afraid of the vet, exactly. It simply has other plans.',
				'Every time.'
			),
			fr: twoParagraphs(
				'Le chat du troisième étage connaît le bruit de sa cage de transport qu’on sort du placard. Le temps qu’on ouvre la porte, il est sous le lit, plat comme un tapis. Ce n’est pas qu’il ait peur du vétérinaire. Il a simplement d’autres projets.',
				'Chaque fois.'
			),
		},
	},
	{
		id: 19,
		segments: {
			en: twoParagraphs(
				'On her first day in Lisbon, Ana asked a stranger the way to the river. He pointed downhill. She asked someone else, who pointed downhill too, and laughed. Where else would a river be? She walked down every street she could find until she saw the water.',
				'It was exactly where they had said.'
			),
			fr: twoParagraphs(
				'Le premier jour à Lisbonne, Ana a demandé à un passant le chemin du fleuve. Il a montré la descente. Elle a demandé à quelqu’un d’autre, qui a montré la descente lui aussi, en riant. Où serait un fleuve, sinon en bas? Elle a descendu toutes les rues qu’elle trouvait jusqu’à voir l’eau.',
				'Il était exactement là où on le lui avait dit.'
			),
		},
	},
	{
		id: 20,
		segments: {
			en: twoParagraphs(
				'Once a year, Paul writes a letter by hand to his oldest friend. It takes him a whole evening, two pens and at least three drafts. His friend answers by email the next morning, in four lines, and Paul reads them over and over.',
				'Then he starts planning next year’s letter.'
			),
			fr: twoParagraphs(
				'Une fois par année, Paul écrit une lettre à la main à son plus vieil ami. Ça lui prend une soirée entière, deux stylos et au moins trois brouillons. Son ami lui répond par courriel le lendemain matin, en quatre lignes, et Paul les relit sans arrêt.',
				'Puis il commence à préparer la lettre de l’an prochain.'
			),
		},
	},
];
