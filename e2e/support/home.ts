/**
 * The home page's address once it has written its Practice text's number
 * in (plan 11g): a bare `/` becomes `/?kind=practice&id=7` as the page
 * loads, `/fr/` becomes `/fr/?kind=practice&id=7`, so a test that waits for
 * the home page waits for that (`toHaveURL` retries until it matches).
 *
 * @param language - The page's language: English at `/`, French at `/fr/`.
 * @returns A pattern for the whole address, e.g. `http://localhost:4174/?kind=practice&id=7`.
 */
export function homeAddress(language: 'en' | 'fr' = 'en'): RegExp {
	return language === 'en'
		? /^[a-z]+:\/\/[^/]+\/\?kind=practice&id=\d+$/
		: /^[a-z]+:\/\/[^/]+\/fr\/\?kind=practice&id=\d+$/;
}
