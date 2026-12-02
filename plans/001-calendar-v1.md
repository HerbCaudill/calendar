# Calendar v1

Herb's own desktop calendar: a client for the Google Calendar API, with weather, snoozed tasks from his tasks app, continuous scrolling, and calendar groups. It was inspired by Devon Zuegel's Sunshine Calendar (https://github.com/devonzuegel/sunshine-calendar). This plan records what Herb decided on 2 December 2026 and what is still open.

## Decided by Herb

- **Desktop only for now.** Mobile would need a different UI. Keep the data layer separate from the UI so a later mobile app can reuse it.
- **A plain client for the Google Calendar API.** Google does the heavy lifting: recurring-event expansion (`singleEvents=true`), invites and RSVPs (`sendUpdates`), reminders and notifications, and incremental sync (`syncToken`). "This and following" edits are not an API operation; the client has to end the old series with `UNTIL` and create a new one.
- **Look:** match the tasks app (`~/Code/HerbCaudill/tasks`): mostly monochrome Tailwind stone, white cards, black primary buttons, IBM Plex Sans and Tabler icons. Color is kept for what should stand out: weather, calendar dots, group stripes and the red "now" line. Shade night hours subtly, using the actual sunrise and sunset.
- **Views:** week (A2 in the mockups), endless month (C) and agenda with a detail pane (D). The week view scrolls continuously sideways. The month view scrolls continuously down, by week.
- **Weather:** in the week view only. Use Open-Meteo hourly data (free, no key) for the device's current location, falling back to Barcelona. Show two continuous horizontal strips at the top of the day headers, above the dates. They join across days with no gaps. The first strip shows conditions (clear, partly cloudy, cloudy, rain, clear night) and the second shows temperature on a fixed absolute color scale. Mark the high and low at the hour they happen, with gray hairlines and small, light labels.
- **Snoozed tasks:** a quiet layer in each day's all-day area, styled like tasks in the tasks app (hollow circle and title). Clicking one opens it in the tasks app. Dragging one to another day re-snoozes it. Herb doesn't block time for tasks, so tasks never become events.
- **Calendars and groups:** the sidebar lists real Google calendars and user-defined groups, such as "DevResults team" and "Family". A group is a synthetic calendar made of other people's calendars. Every calendar and group has three modes:
  - hidden;
  - busy: a thin colored stripe at the day's edge showing merged busy time, with gaps where everyone is free;
  - detailed: the events themselves.
    Colleagues who share only free/busy show as "busy" blocks even in detailed mode (use the freeBusy API).

## Design reference

`mockups/ui-directions.html` is a tabbed mockup browser. Tabs A2, C and D are the chosen directions, and `mockups/build.ts` generates them. `mockups/ui-directions-v1.html` is the first round, kept for history. Match the mockups closely, but they are pictures, not specs: improve details where real data demands it, and show Herb before and after screenshots of visual decisions.

## Expectations

- Follow the repo's `AGENTS.md`, the `code-style`, `app-design` and `mobile-pwa` skills, and red-green TDD for behavior.
- Desktop keyboard use as the `app-design` skill describes: navigation, view switching (`D`, `W`, `M`, `A`), today (`T`), new event (`N`), editing and a shortcut reference (`⌘/`), as in the mockups.
- `pnpm dev` must be enough to run everything locally.
- Commit straight to `main` and push.
- Build on the mini, but Herb uses the MacBook. When showing him a running app, tunnel to the MacBook as the `mini` skill describes.

## Suggested order

1. App shell, sidebar and the three views, using a fixture data source with the mockups' fictional week. Get the layout, continuous scrolling and keyboard model right first.
2. Google sign-in and read-only sync: the calendar list, events through `syncToken`, a local cache in IndexedDB, and the freeBusy API for busy-only calendars.
3. Weather strips and daylight shading from Open-Meteo, with geolocation.
4. Groups and the three display modes, stored locally for now.
5. Editing: create, drag to move or resize with 15-minute snapping (5 with ⌘, 1 with Shift), the detail pane, RSVP, delete, and recurring-event scope choices including "this and following".
6. Snoozed tasks from the tasks app, once the integration question below is settled.

## Settled on 2 December 2026

- **Google OAuth client.** A web client in Herb's existing personal Google Cloud project, connected to herb@devresults.com only. Sign-in uses the authorization-code flow so the token renews silently, with the refresh token in an encrypted HTTP-only cookie.
- **Deployment.** Deployed to https://calendar.herbcaudill.com on Vercel, which also runs the sign-in endpoints. Herb doesn't want the mini as always-on infrastructure.
- **Colleagues.** Other people's calendars are listed individually under People, each with its own display mode, as well as being available for groups.
- **Snoozed tasks.** Turned off with Google for now; the UI stays, tested on fixtures. A local bridge to the `tasks` CLI worked but needs a machine running it. The likely way back is joining Herb's tasks space as a DXOS device, through a package shared with the tasks repo rather than copied code.

## Open questions

- **Where groups live.** Groups are in each browser's local storage, so every browser keeps its own. Decide later whether groups should sync.
- **Snoozed tasks.** When and how to bring them back, per the note above.
