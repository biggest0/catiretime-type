/**
 * Fakes for what jsdom doesn't have: layout (every box is at 0, 0, sized
 * 0), `ResizeObserver` and `document.fonts`. For code that measures the page
 * (`useCaretPosition`, plan 9.2c). The setup file gives every test a still
 * `ResizeObserver` and `document.fonts` (plan 9.3d); these replace them
 * with ones a test controls. Undo them after each test with
 * `vi.restoreAllMocks()`, `vi.unstubAllGlobals()` and `removeFontSet()`.
 */
import { vi } from 'vitest';

/** A box, as `getBoundingClientRect()` gives it. */
interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * Makes every element's `getBoundingClientRect()` ask `layout` where it is.
 *
 * @param layout - Gives an element's box (read again at each call, so a
 *   test can change the layout between measures).
 */
export function stubLayout(layout: (element: HTMLElement) => Box) {
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
		function (this: HTMLElement) {
			const { left, top, width, height } = layout(this);
			return {
				left,
				top,
				width,
				height,
				right: left + width,
				bottom: top + height,
				x: left,
				y: top,
				toJSON: () => ({}),
			};
		}
	);
}

/**
 * Makes every element's computed `line-height` the same number of pixels,
 * as browsers give it (`39px` for 24 px text at 1.625, measured in plan
 * 9.3b). The rest of the computed style is jsdom's.
 *
 * @param px - The line height.
 */
export function stubLineHeight(px: number) {
	const computedStyle = window.getComputedStyle.bind(window);
	vi.spyOn(window, 'getComputedStyle').mockImplementation(
		(element, pseudo) =>
			new Proxy(computedStyle(element, pseudo), {
				get: (style, key) =>
					key === 'lineHeight' ? `${px}px` : Reflect.get(style, key, style),
			})
	);
}

/**
 * Installs a `ResizeObserver` that never fires by itself: the test says
 * when something resized.
 *
 * @returns `resizeAll()`, which calls every observer watching something,
 *   and `watching()`, how many elements are watched.
 */
export function stubResizeObserver() {
	const observers = new Set<FakeResizeObserver>();

	class FakeResizeObserver {
		callback: ResizeObserverCallback;
		watched = new Set<Element>();

		constructor(callback: ResizeObserverCallback) {
			this.callback = callback;
			observers.add(this);
		}

		observe(element: Element) {
			this.watched.add(element);
		}

		unobserve(element: Element) {
			this.watched.delete(element);
		}

		disconnect() {
			this.watched.clear();
		}
	}

	vi.stubGlobal('ResizeObserver', FakeResizeObserver);

	return {
		resizeAll() {
			for (const observer of observers) {
				if (observer.watched.size > 0) {
					observer.callback([], observer as unknown as ResizeObserver);
				}
			}
		},
		watching() {
			let count = 0;
			for (const observer of observers) count += observer.watched.size;
			return count;
		},
	};
}

/**
 * Installs a `document.fonts` whose fonts are loaded until the test starts
 * a load: `startLoading()` fires `loading` and makes `ready` wait, and
 * `finishLoading()` resolves it (as all three browsers do; WebKit fires no
 * `loadingdone`, plan 9.2c).
 *
 * @returns `startLoading()`, `finishLoading()` (await it inside `act`) and
 *   `listening()`, how many listeners are on it.
 */
export function stubFontSet() {
	const listeners = new Set<EventListener>();
	let ready: Promise<void> = Promise.resolve();
	let finish = () => {};

	const fonts = {
		get ready() {
			return ready;
		},
		addEventListener(type: string, listener: EventListener) {
			if (type === 'loading') listeners.add(listener);
		},
		removeEventListener(type: string, listener: EventListener) {
			if (type === 'loading') listeners.delete(listener);
		},
	};
	Object.defineProperty(document, 'fonts', {
		value: fonts,
		configurable: true,
	});

	return {
		startLoading() {
			ready = new Promise((resolve) => {
				finish = resolve;
			});
			for (const listener of listeners) listener(new Event('loading'));
		},
		async finishLoading() {
			finish();
			await ready;
		},
		listening() {
			return listeners.size;
		},
	};
}

/**
 * Takes the fake `document.fonts` away again (jsdom has none; the setup
 * file puts its still one back before the next test).
 */
export function removeFontSet() {
	Reflect.deleteProperty(document, 'fonts');
}
