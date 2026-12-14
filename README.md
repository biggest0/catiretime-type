# Çatire Type

Typing practice with Çatire Time's satirical articles, classic literature, poems, quotes and drills, in English and French. It shares accounts with Çatire Time: one account signs in to both.

**Status: in progress.** What exists today is the app's shell: accounts (email and password, or Google), English and French, light and dark themes, two visual styles (Classic and Modern), and the privacy page. The typing itself comes next.

This repository is the frontend only. The content and the accounts come from the Çatire backend, a separate repository.

## Run it

You need Node 22 (see `.nvmrc`) and npm.

```bash
npm ci
cp .env.example .env.development
npm run dev
```

The app opens on `http://localhost:5173`. Fill in `.env.development` first:

- `VITE_API_URL`: the backend's address, without a trailing slash. Signing in needs the backend running and allowing this app's address.
- `VITE_GOOGLE_CLIENT_ID` and `VITE_GOOGLE_REDIRECT_URI`: Google sign-in. Leave them empty and the app offers no Google button.

Never commit `.env.development`.

## Test it

```bash
npm run format:check
npm run lint
npm run build
npm run test
npx playwright install
npm run test:e2e
```

- `npm run test` runs the unit tests (Vitest).
- `npm run test:e2e` builds the app, then runs the end-to-end tests (Playwright) in Chromium, Firefox and WebKit. They answer the backend's requests themselves, so no server is needed. `npx playwright install` downloads the three browsers, once per machine.

## Built with

React, TypeScript, Vite, Tailwind CSS, Redux Toolkit (RTK Query), React Router, i18next and Base UI. Vitest and Playwright for the tests.

## Branches and releases

- `development`: day-to-day work.
- `main`: what's live. Every merge into it publishes the site to GitHub Pages.
- Each release raises the version in `package.json` and is tagged `vX.Y.Z`.

## A starting point for other Çatire apps

The tag `shell-v1` is this app before any typing code: the accounts, languages, themes, layout, tests and deploy that any Çatire app on the same accounts needs. To start a new app from it:

1. Copy the files at the tag, without the history: `git archive shell-v1`, or the tag's "Source code" download on GitHub.
2. Change the app's own values:
   - its name and version in `package.json` and `package-lock.json`;
   - its address in `package.json`, `index.html` and `src/config/config.ts`;
   - its name and id in `src/constants/site.ts`;
   - its development and preview ports in `vite.config.ts` and `playwright.config.ts`;
   - its titles, description, tagline and privacy page in `src/i18n/en/common.json` and `src/i18n/fr/common.json`.
3. Have the backend list the new app's address and id.

The tests read the app's values from these files, so they pass unchanged in the new app.

## Licence

No licence is granted: all rights are reserved. You may read the code here, but not reuse it without permission.
