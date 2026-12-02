# Calendar

Herb's personal desktop calendar: a browser client for the Google Calendar API, with hourly weather, snoozed tasks from his tasks app, continuous scrolling, and calendar groups. See [the v1 plan](plans/001-calendar-v1.md) for what Herb decided and what is still open, and [the mockups](mockups/ui-directions.html) for the chosen design (tabs A2, C and D).

## Development

Use pnpm. `pnpm dev` starts the app. Before finishing a change, run `pnpm typecheck`, `pnpm test run`, `pnpm lint` and `pnpm format`. Run `pnpm test:pw` for browser behavior and `pnpm build` for build or PWA changes; `pnpm test:all` runs everything.

The app reads Google Calendar when `VITE_GOOGLE_CLIENT_ID` is set in `.env` and shows the mockups' fictional week otherwise, or whenever the URL has `?fixtures`. Browser tests always use `?fixtures` and stub Open-Meteo, which supplies hourly weather without a key.

`pnpm dev` also serves a small local API from `server/` through a Vite plugin, so it stays one command. `/api/google/*` signs in to Google with the authorization-code flow. The web OAuth client is in Herb's personal Google Cloud project, with http://localhost:5179 as an authorized origin and http://localhost:5179/api/google/callback as a redirect URI. Its secret goes in a git-ignored `.env.local` as `GOOGLE_CLIENT_SECRET`, and the refresh token is kept in `~/.local/state/calendar/google-token.json`.

Snoozed tasks show only on fixtures for now. Herb turned them off with Google rather than run a local bridge to the `tasks` CLI or keep the mini running as a server; the likely way back is joining his tasks space as a DXOS device through a package shared with the tasks repo.

Keep the Google Calendar, weather and tasks data layer separate from the UI, so a later mobile app can reuse it. Use IBM Plex fonts, Tabler icons and the tasks app's monochrome stone palette. Follow the shared `code-style`, `app-design` and `mobile-pwa` skills.

`mockups/build.ts` generates `mockups/ui-directions.html` (`node mockups/build.ts`). `mockups/build-v1.ts` and `ui-directions-v1.html` are the first round, kept for history.

On the mini, Corepack's check for the newest pnpm can take over a minute per call. Set `COREPACK_DEFAULT_TO_LATEST=0` if pnpm commands are slow to start.

## Task tracking

This repository uses beads (`bd`). Run `bd prime` for task-tracking context.
