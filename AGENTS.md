# Calendar

Herb's personal calendar runs on desktop and phone. It uses the Google Calendar API, with hourly weather, snoozed tasks from his tasks app, continuous scrolling, and calendar groups. See [the v1 plan](plans/001-calendar-v1.md) for what Herb decided and what is still open, and [the mockups](mockups/ui-directions.html) for the desktop design (tabs A2, C and D).

## Development

Use pnpm. `pnpm dev` starts the app. Before finishing a change, run `pnpm typecheck`, `pnpm test run`, `pnpm lint` and `pnpm format`. Run `pnpm test:pw` for browser behavior and `pnpm build` for build or PWA changes; `pnpm test:all` runs everything.

The app reads Google Calendar when `VITE_GOOGLE_CLIENT_ID` is set in `.env` and shows the mockups' fictional week otherwise, or whenever the URL has `?fixtures`. Browser tests always use `?fixtures` and stub Open-Meteo, which supplies hourly weather without a key.

The expanded forecast uses BigDataCloud's client-side reverse geocoding API to name the device position used for the forecast. Barcelona is the named fallback when geolocation is unavailable. The lookup runs from the browser and requires no key.

Google sign-in uses the authorization-code flow in `server/createGoogleAuthHandler.ts`, which `pnpm dev` serves through a Vite plugin and Vercel serves from `api/google/[action].ts`. The web OAuth client is in Herb's personal Google Cloud project; each origin the calendar runs on (http://localhost:5179 and https://calendar.herbcaudill.com) needs to be an authorized origin, with `/api/google/callback` on it as a redirect URI. The refresh token lives in an encrypted HTTP-only cookie. `GOOGLE_CLIENT_SECRET` and `SESSION_SECRET`, which encrypts that cookie, go in a git-ignored `.env.local` for development and in the Vercel project's environment for production.

Snoozed tasks show only on fixtures for now. Herb turned them off with Google rather than run a local bridge to the `tasks` CLI or keep the mini running as a server; the likely way back is joining his tasks space as a DXOS device through a package shared with the tasks repo.

The phone and desktop layouts share calendar data, filters and editing. Each remembers its own view. Phones start in 3 days. Keep the Google Calendar, weather and tasks data layer separate from the UI. Use IBM Plex fonts, Tabler icons and the tasks app's monochrome stone palette. Follow the shared `code-style`, `app-design` and `mobile-pwa` skills.

The app updates itself silently (`src/components/UpdateNotice.tsx`): it reloads into a new version only when the page is hidden, or just after it starts or returns, and only if a cancelable `beforeunload` goes unprevented. Anything that holds unsaved work, such as an editor with changes or a save still in flight, must hold `useLeaveGuard` while it does. Work a reload would lose that is not worth a prompt when closing the tab, such as a half-typed guest, uses `useHoldUpdates` instead.

`mockups/build.ts` generates `mockups/ui-directions.html` (`node mockups/build.ts`). Run `node mockups/build-mobile.ts` to generate the interactive [phone prototype](mockups/mobile.html) from `mockups/mobile.template.html` and the original four layouts in `mockups/mobile-directions.html`. The phone sidebar switches between Agenda, Day, 3 days, Week and Month above the calendar controls. Leave the mini calendar out of the phone sidebar. `mockups/build-v1.ts` and `ui-directions-v1.html` are the first round, kept for history.

On the mini, Corepack's check for the newest pnpm can take over a minute per call. Set `COREPACK_DEFAULT_TO_LATEST=0` if pnpm commands are slow to start.

## Task tracking

This repository uses beads (`bd`). Run `bd prime` for task-tracking context.
