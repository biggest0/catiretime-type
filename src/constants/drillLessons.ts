import type { Language } from '@/i18n/types';

/**
 * A drill lesson built into the app (plan 12.4a, D23): letter groups that
 * build muscle memory, typed as written, or as a random test of its keys
 * (12.4b). The page turns it into a `DrillLesson`, its title in the page's
 * language and its number as the id, when it lists the lessons (12.5).
 */
export interface BuiltInDrillLesson {
	/**
	 * Its number in the address (`/?kind=drill&id=7`): never changed or
	 * reused, so a shared link or a reload keeps its lesson.
	 */
	id: number;
	/** Its title in each language; a language without one is a type error. */
	title: Record<Language, string>;
	/** Every key it uses, each once: what its random test draws from. */
	keys: string;
	/** The keys it introduces: every one in a review, and in the first. */
	newKeys: string;
	/** Its three paragraphs, as typed: groups of its keys, one space between. */
	paragraphs: readonly string[];
}

/** The home row's eight keys, where the fingers rest: the first lesson. */
const HOME_ROW = 'asdfjkl;';

/** The home and top rows, with g and h: what lesson 8 reviews. */
const TOP_ROWS = 'asdfjkl;gheirutywoqp';

/** Every letter, with the four marks beside them: what lesson 14 reviews. */
const ALL_LETTERS = `${TOP_ROWS}vmc,x.z/bn`;

/** The capitals the left hand types, with the right hand's Shift. */
const LEFT_CAPITALS = 'QWERTASDFGZXCVB';

/** The capitals the right hand types, with the left hand's Shift. */
const RIGHT_CAPITALS = 'YUIOPHJKLNM';

/** The number row's digits: lesson 17's keys, alone (owner, 12.4a: 5c). */
const DIGITS = '1234567890';

/** Every letter, capital and digit: what the punctuation lessons add to. */
const BEFORE_MARKS = `${ALL_LETTERS}${LEFT_CAPITALS}${RIGHT_CAPITALS}${DIGITS}`;

/** Every key the lessons teach: what lesson 20 reviews. */
const EVERY_KEY = `${BEFORE_MARKS}'"-?!:()`;

/**
 * The drill lessons built into the app (plan 12.4a, D23), on a QWERTY
 * keyboard (English keyboards and Quebec's Canadian French one). Letter
 * groups, not words (owner: "variations of letters together like a as ad
 * asd adf afd"); a few spell something by chance.
 *
 * **The order** (owner, 12.4a: 1a): the home row's eight keys first (6a:
 * "at least 8", never two keys alone), then a pair a lesson across the top
 * row, a review of the two rows (8), the bottom row's pairs, a review of
 * every letter (14), the capitals of each hand (15, 16), the digits (17,
 * alone: 5c; one lesson, so it has 8 keys at least), the punctuation in
 * two (18, 19), and a review of everything (20). Each lesson's keys are
 * every key taught before it and its own new ones; a review's are all new.
 *
 * **The pattern** (2a), three paragraphs of about 110 to 160 characters:
 * the easy start, each new key alone, then with each neighbour, then runs
 * growing a key at a time (owner: "a as ad af asd asf"); the reach, each
 * new key from the home key under it (`ded`, `kik`); then mixed groups
 * that bring in the earlier keys. Every group holds one of the lesson's
 * new keys. Written out as data (3a) and titled beside it in each language
 * (4a), so this file loads only with Drills (12.5): never import it from
 * the main file. The quotes are the straight ones a key types.
 *
 * A lesson keeps its number for good; a new one takes the next number, at
 * the end. `drillLessons.test.ts` checks every rule above.
 */
export const DRILL_LESSONS: readonly BuiltInDrillLesson[] = [
	{
		id: 1,
		title: { en: 'Home row', fr: 'Rangée de base' },
		keys: HOME_ROW,
		newKeys: HOME_ROW,
		paragraphs: [
			'a as ad af asd asf adf asdf j jk jl j; jkl jk; jl; jkl;',
			'f fd fs fa fds fda fsa fdsa ; ;l ;k ;j ;lk ;lj ;kj ;lkj',
			'sdf lkj dsa kl; fja dk; sl ja; fdk lsa ;dj kaf',
		],
	},
	{
		id: 2,
		title: { en: 'G and H', fr: 'G et H' },
		keys: 'asdfjkl;gh',
		newKeys: 'gh',
		paragraphs: [
			'g gf gd gs ga gfd gfs gds gfds h hj hk hl h; hjk hjl hkl hjkl',
			'fgf fgf fg gf jhj jhj jh hj gh hg ghg hgh',
			'gda hjk fgh hsl dgk jha ghl shd agf khg ;gh lhd',
		],
	},
	{
		id: 3,
		title: { en: 'E and I', fr: 'E et I' },
		keys: 'asdfjkl;ghei',
		newKeys: 'ei',
		paragraphs: [
			'e ed es ea ef eds eda edf edsa i ik ij il i; ikj ikl ik; ikl;',
			'ded ded de ed kik kik ki ik ei ie eie iei',
			'dei ide sei lik dek ied kie fei jie hei gei eil',
		],
	},
	{
		id: 4,
		title: { en: 'R and U', fr: 'R et U' },
		keys: 'asdfjkl;gheiru',
		newKeys: 'ru',
		paragraphs: [
			'r rf rd rs ra rfd rfs rds rfds u uj uk ul u; ujk ujl ukl ujkl',
			'frf frf fr rf juj juj ju uj ru ur rur uru',
			'rei uer sru kru fru dru reh ius lur gru ued rik',
		],
	},
	{
		id: 5,
		title: { en: 'T and Y', fr: 'T et Y' },
		keys: 'asdfjkl;gheiruty',
		newKeys: 'ty',
		paragraphs: [
			't tf td ts ta tfd tfs tds tfds y yj yk yl y; yjk yjl ykl yjkl',
			'ftf ftf ft tf jyj jyj jy yj ty yt tyt yty',
			'tyr ytu tde kty syt fyt yur tid hyt lyt gty yke',
		],
	},
	{
		id: 6,
		title: { en: 'W and O', fr: 'W et O' },
		keys: 'asdfjkl;gheirutywo',
		newKeys: 'wo',
		paragraphs: [
			'w ws wd wf wa wsd wsf wdf wsdf o ol ok oj o; olk olj okj olkj',
			'sws sws sw ws lol lol lo ol wo ow wwo oow',
			'wor oew dwo lwo twi ows kow fwo yow rwe gow wio',
		],
	},
	{
		id: 7,
		title: { en: 'Q and P', fr: 'Q et P' },
		keys: TOP_ROWS,
		newKeys: 'qp',
		paragraphs: [
			'q qa qs qd qf qas qad qsd qasd p p; pl pk pj p;l p;k plk p;lk',
			'aqa aqa aq qa ;p; ;p; ;p p; qp pq qpq pqp',
			'qiu pwo qep pak qod plu qir pye qou spq dpq jqp',
		],
	},
	{
		id: 8,
		title: { en: 'Home and top rows', fr: 'Rangées de base et du haut' },
		keys: TOP_ROWS,
		newKeys: TOP_ROWS,
		paragraphs: [
			'q qw qwe qwer qwert p po poi poiu poiuy',
			'aq sw de fr ft jy ju ki lo ;p qa ws ed rf tf yj uj ik ol p;',
			'wrd kiu teq jsh ypl gro fia dwe lus ;kp tho ewa',
		],
	},
	{
		id: 9,
		title: { en: 'V and M', fr: 'V et M' },
		keys: `${TOP_ROWS}vm`,
		newKeys: 'vm',
		paragraphs: [
			'v vf vd vs va vfd vfs vds vfds m mj mk ml m; mjk mjl mkl mjkl',
			'fvf fvf fv vf jmj jmj jm mj vm mv vmv mvm',
			'vom mav evi miv uvm vem mov rvm tmv vmi qmv pvm',
		],
	},
	{
		id: 10,
		title: { en: 'C and comma', fr: 'C et virgule' },
		keys: `${TOP_ROWS}vmc,`,
		newKeys: 'c,',
		paragraphs: [
			'c cd cs ca cf cds cdf csa cdsf k, l, j, ;, kl, jk, lj, jkl,',
			'dcd dcd dc cd k,k k,k k, ,k c, ,c c,c ,c,',
			'cor, mci, ceu, vca, sci, tca, cyo, pci, ec, uc, rci, ca,',
		],
	},
	{
		id: 11,
		title: { en: 'X and period', fr: 'X et point' },
		keys: `${TOP_ROWS}vmc,x.`,
		newKeys: 'x.',
		paragraphs: [
			'x xs xd xf xa xsd xsf xdf xsdf l. k. j. ;. kl. jl. lk. jkl.',
			'sxs sxs sx xs l.l l.l l. .l x. .x x.x .x.',
			'xor. mxi. exa. vxo. sxi. txe. xyo. pxe. ux. rx. cx. xa.',
		],
	},
	{
		id: 12,
		title: { en: 'Z and slash', fr: 'Z et barre oblique' },
		keys: `${TOP_ROWS}vmc,x.z/`,
		newKeys: 'z/',
		paragraphs: [
			'z za zs zd zf zas zad zsd zasd ;/ l/ k/ j/ ;l/ ;k/ lk/ ;lk/',
			'aza aza az za ;/; ;/; ;/ /; z/ /z z/z /z/',
			'zo/ az/ zie z/x qz/ vz/ zor zum/ pz/ yz/ ez/ zy/',
		],
	},
	{
		id: 13,
		title: { en: 'B and N', fr: 'B et N' },
		keys: ALL_LETTERS,
		newKeys: 'bn',
		paragraphs: [
			'b bf bd bs ba bfd bfs bds bfds n nj nk nl n; njk njl nkl njkl',
			'fbf fbf fb bf jnj jnj jn nj bn nb bnb nbn',
			'bno nbi bne bnu obn ubn tbn nby rbn vnb cnb zbn',
		],
	},
	{
		id: 14,
		title: { en: 'Every letter', fr: 'Toutes les lettres' },
		keys: ALL_LETTERS,
		newKeys: ALL_LETTERS,
		paragraphs: [
			'z zx zxc zxcv zxcvb / /. /., /.,m /.,mn',
			'qaz wsx edc rfv tgb yhn ujm ik, ol. p;/',
			'bvq nmz xyc wjp keo fru. ldg ,ts hia mov/',
		],
	},
	{
		id: 15,
		title: { en: 'Capitals, left hand', fr: 'Majuscules, main gauche' },
		keys: `${ALL_LETTERS}${LEFT_CAPITALS}`,
		newKeys: LEFT_CAPITALS,
		paragraphs: [
			'Aa Ss Dd Ff Gg Qq Ww Ee Rr Tt Zz Xx Cc Vv Bb',
			'A As Asd Asdf S Sd Sdf D Df Dfg F Fg Fgh',
			'Dok Fli Snu Rma Wep Txi Gol Ezn Vik Bor Cyl Qum',
		],
	},
	{
		id: 16,
		title: { en: 'Capitals, right hand', fr: 'Majuscules, main droite' },
		keys: `${ALL_LETTERS}${LEFT_CAPITALS}${RIGHT_CAPITALS}`,
		newKeys: RIGHT_CAPITALS,
		paragraphs: [
			'Jj Kk Ll Hh Yy Uu Ii Oo Pp Nn Mm',
			'J Ja Jas K Ks Ksd L Ld Ldf H Hf Hfg',
			'Kat Lom Hiv Jel Nur Mox Pek Yld Ubr Ime Ozc Hrd',
		],
	},
	{
		id: 17,
		title: { en: 'Numbers', fr: 'Chiffres' },
		keys: DIGITS,
		newKeys: DIGITS,
		paragraphs: [
			'1 2 3 4 5 6 7 8 9 0 11 22 33 44 55 66 77 88 99 00',
			'1 12 123 1234 12345 0 09 098 0987 09876',
			'14 253 31 524 76 135 42 908 2 687 21 5039',
		],
	},
	{
		id: 18,
		title: {
			en: 'Apostrophe, quotes and hyphen',
			fr: 'Apostrophe, guillemets et trait d’union',
		},
		keys: `${BEFORE_MARKS}'"-`,
		newKeys: `'"-`,
		paragraphs: [
			`;'; ;'; ;' '; l' j' d' s' ;-; ;-; ;- -;`,
			`' 'a 'as 'asd " "a "as "asd - -a -as -asd`,
			`"Kf" l'u d'o s'e a-s 3-4 "Lm" k-j t'y "Q" b-n`,
		],
	},
	{
		id: 19,
		title: { en: 'More punctuation', fr: 'Encore de la ponctuation' },
		keys: EVERY_KEY,
		newKeys: '?!:()',
		paragraphs: [
			'? ?? ! !! : :: ( (( ) )) () ?! !?',
			'l: k: a? s? d! f! (a) (as) (asd) (asdf)',
			'Ko? Aj! Lm: (k) (3) Fe? Ru! tq: (Hy) xv? (9) Bn!',
		],
	},
	{
		id: 20,
		title: { en: 'Everything', fr: 'Tout ensemble' },
		keys: EVERY_KEY,
		newKeys: EVERY_KEY,
		paragraphs: [
			'Aq Sw De Fr Gt Hy Ju Ki Lo P; Za Xs Cd Vf Bg Nh Mj',
			'1a 2s 3d 4f 5g 6h 7j 8k 9l 0; a1 s2 d3 f4',
			`"Kf" l'u (3) Ru! tq: x-v Bn? 42. Zo, Py/ Hi;`,
		],
	},
];
