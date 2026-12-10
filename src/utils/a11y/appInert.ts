/**
 * The `id` of the element the app renders into: `index.html` has the
 * element, and `main.tsx` renders into it. Change all three together.
 */
export const APP_ROOT_ID = 'root';

/**
 * How many callers hold the app inert now. Counted, so the app comes back
 * only when the last lets go, whatever order they start and end in.
 */
let holds = 0;

/**
 * Makes the whole app inert until the function it returns is called: nothing
 * in it can be focused, clicked or read out by a screen reader. A
 * full-screen loading cat uses it, so no Tab stop hides under the cat (WCAG
 * 2.4.11). The cat has to be rendered outside the app, or it would be inert
 * too.
 *
 * Several callers can hold it at once: the app comes back when the last one
 * lets go.
 *
 * @returns Lets go of this hold. Calling it again does nothing.
 */
export function makeAppInert(): () => void {
	const root = document.getElementById(APP_ROOT_ID);
	// unit tests render the app elsewhere: there's nothing to make inert
	if (!root) return () => {};

	holds += 1;
	// the attribute, not `root.inert = true`: browsers treat them the same,
	// and jsdom (unit tests) has no such property
	root.setAttribute('inert', '');

	let isReleased = false;
	return () => {
		if (isReleased) return;
		isReleased = true;
		holds -= 1;
		if (holds === 0) root.removeAttribute('inert');
	};
}
