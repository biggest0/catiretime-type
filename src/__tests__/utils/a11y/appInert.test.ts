import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { APP_ROOT_ID, makeAppInert } from '@/utils/a11y/appInert';

/** The element the app renders into, as `index.html` has it. */
let root: HTMLElement;

beforeEach(() => {
	root = document.createElement('div');
	root.id = APP_ROOT_ID;
	document.body.append(root);
});

afterEach(() => {
	root.remove();
});

describe('makeAppInert', () => {
	it('makes the app inert until it lets go', () => {
		const release = makeAppInert();
		expect(root).toHaveAttribute('inert');

		release();

		expect(root).not.toHaveAttribute('inert');
	});

	it('keeps the app inert until the last of several holds lets go', () => {
		const releaseFirst = makeAppInert();
		const releaseSecond = makeAppInert();

		releaseFirst();
		expect(root).toHaveAttribute('inert');

		releaseSecond();
		expect(root).not.toHaveAttribute('inert');
	});

	it('counts a hold let go twice only once', () => {
		const releaseFirst = makeAppInert();
		const releaseSecond = makeAppInert();

		releaseFirst();
		releaseFirst();

		// the second hold still stands
		expect(root).toHaveAttribute('inert');
		releaseSecond();
		expect(root).not.toHaveAttribute('inert');
	});

	it('does nothing where the page has no app element', () => {
		root.remove();

		const release = makeAppInert();

		expect(() => release()).not.toThrow();
	});
});
