/// <reference types="vitest/config" />
import { defineConfig, runnerImport, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };

/**
 * Vendor chunk name → the npm packages that go in it (see `manualChunks`).
 *
 * A package that isn't named here still ends up in one of these files when
 * a named package imports it: Rollup keeps a dependency with what uses it
 * (`scheduler` with `react-dom`, the `@floating-ui` packages with base-ui).
 * So name the packages whose code you want to place, and check the result
 * with `npm run build:report`, which lists what each file really holds.
 * `react-router` is named because `react-router-dom` only re-exports it: the
 * router's code is in that package.
 */
export const vendorChunks: Record<string, string[]> = {
	react: ['react', 'react-dom', 'react-router', 'react-router-dom'],
	redux: ['@reduxjs/toolkit', 'react-redux'],
	i18n: ['i18next', 'react-i18next', 'i18next-browser-languagedetector'],
	baseui: ['@base-ui/react'],
};

// package.json is the single source of truth for the app version and public
// origin; both are injected at build time and read back in
// src/config/config.ts.
const define = {
	__APP_VERSION__: JSON.stringify(pkg.version),
	__SITE_URL__: JSON.stringify(pkg.homepage.replace(/\/$/, '')),
};

// `@/` is `src/`, for the app, the tests and the language pages below
const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) };

/**
 * Writes the HTML of every page with an address per language, in every
 * language: `dist/index.html` and `dist/fr/index.html`, each with its own
 * `lang`, title, description, canonical address, `og:` tags and `hreflang`
 * links (plan 4.6, CK). The host then answers `/fr/` with the French page
 * before any JavaScript runs, which is what search engines index; without
 * it, `/fr/` would be the not-found copy of the English page.
 *
 * The pages come from `src/utils/seo/languagePages.ts`, the app's own code,
 * so they follow its languages, addresses and texts. This config can't
 * import it (Node doesn't know the `@/` alias the app's files use), so
 * Vite's module runner loads it with the alias (`runnerImport`, about 40 ms).
 * Runs once Vite has written index.html (`enforce: 'post'`), in builds only.
 *
 * @returns The plugin.
 */
function languagePages(): Plugin {
	return {
		name: 'catire:language-pages',
		apply: 'build',
		enforce: 'post',
		async generateBundle(_options, bundle) {
			const index = bundle['index.html'];
			if (index?.type !== 'asset' || typeof index.source !== 'string') {
				this.error('index.html is missing from the build');
			}

			const { module } = await runnerImport<{
				languagePages: (
					template: string
				) => { fileName: string; html: string }[];
			}>('/src/utils/seo/languagePages.ts', {
				configFile: false,
				logLevel: 'error',
				define,
				resolve: { alias },
			});

			for (const { fileName, html } of module.languagePages(index.source)) {
				// the default language's home page is index.html itself
				if (fileName === index.fileName) index.source = html;
				else this.emitFile({ type: 'asset', fileName, source: html });
			}
		},
	};
}

/**
 * Writes `dist/404.html`, a copy of `dist/index.html`. GitHub Pages answers
 * every address that has no file of its own (`/login`, a reload of
 * `/account`) with the site's `404.html`, still with a 404 status: the app
 * then starts and shows the right page. Without it, the host shows its own
 * "not found" page instead. Listed after `languagePages()`, which rewrites
 * `index.html` in the same step: plugins with the same hook run in order.
 *
 * @returns The plugin.
 */
function notFoundPage(): Plugin {
	return {
		name: 'catire:not-found-page',
		apply: 'build',
		enforce: 'post',
		generateBundle(_options, bundle) {
			const index = bundle['index.html'];
			if (index?.type !== 'asset') {
				this.error('index.html is missing from the build');
			}
			this.emitFile({
				type: 'asset',
				fileName: '404.html',
				source: index.source,
			});
		},
	};
}

// https://vite.dev/config/
export default defineConfig({
	define,
	plugins: [react(), tailwindcss(), languagePages(), notFoundPage()],
	server: {
		host: 'localhost',
		port: 5173,
		// fail loudly when the port is taken instead of silently moving to the
		// next one
		strictPort: true,
	},
	// `vite preview` (used by Playwright). Not Vite's default 4173, which other
	// local apps use: Playwright reuses whatever server answers on its port.
	preview: {
		host: 'localhost',
		port: 4174,
		strictPort: true,
	},
	resolve: { alias },
	base: '/',
	build: {
		// Font files always stay files. By default Vite embeds any file under
		// 4 kB in the stylesheet as base64 text, and the font packages ship
		// tiny files for scripts almost no page uses (Gothic, Runic…): every
		// visitor then downloaded them inside the CSS, before the first paint.
		// As files, a browser fetches only the ones whose characters are on
		// the page. Other small files keep the default (undefined).
		assetsInlineLimit: (filePath) =>
			/\.woff2?$/.test(filePath) ? false : undefined,
		rollupOptions: {
			output: {
				// Rarely-changing vendors in their own cacheable chunks: an app deploy
				// doesn't invalidate them, and the browser fetches them in parallel.
				// Modules are matched by file path, so every file of a package lands
				// in its chunk: subpaths like react-dom/client and react/jsx-runtime,
				// and the wrappers Vite generates for CommonJS packages like React.
				// The object form ({ react: ['react', …] }) matches import names
				// only: once Redux was imported, it put React itself in the redux
				// chunk and the JSX runtime in baseui.
				manualChunks(id) {
					for (const [chunk, packages] of Object.entries(vendorChunks)) {
						if (packages.some((pkg) => id.includes(`/node_modules/${pkg}/`))) {
							return chunk;
						}
					}
					// everything else (the app's own code): Vite's default splitting
					return undefined;
				},
			},
		},
	},
	test: {
		environment: 'jsdom',
		include: ['src/__tests__/**/*.test.{ts,tsx}'],
		setupFiles: ['src/__tests__/setup.ts'],
		// Vitest replaces every CSS file with an empty string, since components
		// don't need styles to be tested. A stylesheet imported as text
		// (`?raw`) keeps its content: tokenContrast.test.ts reads the colour
		// tokens from index.css.
		css: { include: /\.css\?raw$/ },
	},
});
