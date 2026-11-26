# Horvian

**Make the hour count.** A local-first desktop app for quests, weekly planning, calendar events and focus sessions.

No account. No cloud. No telemetry. Everything lives in one SQLite file on your machine, and the network is only used for calendar links you add yourself.

![Horvian Today view](screenshots/01-today.png)

## Download

| Platform | File | Notes |
| --- | --- | --- |
| Windows 10/11 (x64) | `Horvian-1.3.0-win-x64-setup.exe` | **Installer** — Start menu entry, desktop shortcut and uninstall via *Apps & features*. Installs per user, no admin rights. |
| Windows 10/11 (x64) | `Horvian-1.3.0-win-x64.exe` | Portable single executable. No installer; it unpacks to a temporary folder and starts. |
| Linux (x86_64) | `Horvian-1.3.0-linux-x86_64.deb` | Install with `sudo apt install ./Horvian-1.3.0-linux-x86_64.deb` (Debian/Ubuntu). |
| Linux (x86_64) | `Horvian-1.3.0-linux-x86_64.AppImage` | `chmod +x` the file and run it. Needs FUSE; without FUSE use `--appimage-extract-and-run`. |

All builds are unsigned. Windows SmartScreen may show "Unknown publisher" — choose **More info → Run anyway**. macOS is not built yet.

All files are built from this source and attached to the GitHub release; the local copies sit in `releases/`.

Verify your download against `SHA256SUMS.txt`:

```bash
sha256sum -c SHA256SUMS.txt
```

## What it does

| Area | What you get |
| --- | --- |
| **Today** | Daily plan with times and priorities, quick add, inbox, quest hours, daily goal, streak, 7-day history, hours per quest. Blocked tasks stay visible but greyed out. |
| **Quests** | Long-term goals with milestones, target progress, total and weekly hours, linked tasks, archive and due dates. |
| **Plan** | Week board with backlog and drag & drop. Timed and high-priority tasks come first. Ctrl/⌘-drag or right-click creates an animated copy that you drop on a day. |
| **Tasks** | Recurrence (daily/weekly/monthly), dependencies ("blocked by"), time, priority, estimate and notes. |
| **Calendar** | Month grid plus a week view with real time blocks. Drag events to copy them, move local copies, drop tasks onto a day and time. Toggle single calendars or all external events without moving the layout. |
| **Focus** | Full-screen focus view with aurora background, a large progress dial, remaining time and expected end. Only today's open tasks are offered. Durations 15/25/45/60/custom and stop/save/complete/discard. |
| **Review** | Weekly stats, hours per quest, focus heatmap by time of day, manual sessions you can add, correct and delete, and a reflection form with a rating. |
| **Settings** | Seven themes plus System, English/German, daily goal, JSON export/import, calendar management, data folder, delete all data, replay the tour. |

### Today

Your day, the week's shape and where the hours went — in one screen. A new task opens in a compact dialog with quest, day, time, priority, estimate, repeat, blocker and notes.

![Today](screenshots/01-today.png)

![New task dialog](screenshots/02-new-task.png)

### Quests and milestones

Long-running goals stay connected to the tasks and focus time that move them.

![Quests](screenshots/03-quests.png)

![Quest detail with milestones](screenshots/04-quest-detail.png)

### Week plan, copy and the trash bin

Timed and high-priority tasks come first. Drag a task to move it, Ctrl/⌘-drag or right-click to lift an animated copy. While a copy is lifted, a trash bin appears at the right edge: drop the copy there to delete the original task. `Esc` or another right-click cancels.

![Week plan](screenshots/05-week-plan.png)

![Right-click copy with trash bin](screenshots/06-copy-and-trash.png)

### Calendar

Month grid with a day agenda, or a week view with real 15-minute time blocks. Hiding calendars or external events keeps the toolbar and grid height stable — nothing jumps around.

![Calendar month](screenshots/07-calendar-month.png)

![Calendar week](screenshots/09-calendar-week.png)

![Connect a calendar](screenshots/08-calendar-connect.png)

### Focus

One task, one timer, everything else waits. The dial fills as the session runs and shows when it will end.

![Focus session](screenshots/10-focus-session.png)

### Review

Hours, completed tasks, sessions, a heatmap by hour of day, editable manual sessions and a short reflection.

![Weekly review](screenshots/11-weekly-review.png)

### Settings and themes

Midnight, Paper, Ember, Ocean, Forest, Plum, Mono — or follow the system.

![Settings](screenshots/12-settings.png)

![Light theme settings](screenshots/13-light-settings.png)

![Light theme](screenshots/14-light-today.png)

![Command palette](screenshots/15-command-palette.png)

## Calendar support

Open **Connect calendar** in the Calendar view:

- **Import an ICS file** exported from Google Calendar, Outlook, Apple Calendar, Nextcloud and most other providers.
- **Subscribe to a calendar link** (`https://…/calendar.ics`). Apple `webcal://` links are accepted and rewritten to `https://`.
- **Week view** shows seven day columns with an hour grid, all-day entries on top and real time blocks for events and tasks. Task blocks can be dragged to another day and time in 15-minute steps.
- **Copy events** by dragging them to another day or time. Imported events stay where they are and produce an independent local copy that keeps title, notes, location and duration. That copy can be moved normally and deleted from the event dialog; Ctrl/⌘ or Alt while dragging creates another copy. Tasks move when dragged and duplicate with Ctrl/⌘ or Alt.
- **Turn an event into a task** from the event dialog, with date, time, duration, quest and priority.
- **Hide sources or events** per calendar with the eye icon, hide all external events with one button, or hide a single event from its dialog. Hidden state survives syncing and can be restored from the hidden-events list.

### CalDAV two-way sync

Connect a calendar collection directly (URL, user name, password), for example `https://cloud.example.com/remote.php/dav/calendars/me/work/`. Discovery (`well-known`, `PROPFIND`) is not implemented, so the URL must point at the collection.

- **Read:** events are loaded with `REPORT` for 12 months back and 24 months ahead.
- **Write (optional):** open tasks with a date and time are written as `VEVENT` with a stable `horvian-task-<id>` UID. Completing, deleting or unscheduling a task removes the event on the next sync. Writing can be switched off per source.
- **Conflicts:** updates use ETags (`If-Match`). On `412` Horvian fetches the current ETag and writes again, so the local task wins instead of failing silently.
- **Credentials:** stay in the main process, encrypted with the system keychain (`safeStorage`). Without a keychain they are only base64-encoded; the app says so. Passwords never appear in snapshots, exports or logs.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New task | `N` |
| Open focus | `F` |
| Command palette | `Ctrl/⌘ K` |
| Complete in focus | `Ctrl/⌘ Enter` |
| Close dialogs / cancel copy | `Esc` |

## Privacy and data

- SQLite database in the per-user app data folder (`~/.config/Horvian/horvian.db` on Linux, `%APPDATA%\Horvian\horvian.db` on Windows). The exact path is shown in Settings.
- Renderer runs with `contextIsolation`, `sandbox`, no Node integration and no network access (`connect-src 'none'`). Calendar downloads happen in the main process only, only for `http(s)` links you added, with a 15–20 s timeout and an 8 MB limit.
- Export is a complete JSON file. Import merges records and keeps existing ones. "Delete all data" removes product data but keeps your settings.
- No auto-update, no crash reporting, no analytics.

## Build from source

Requirements: Node.js 22 or newer (the app uses the built-in `node:sqlite`), npm and a desktop session for the UI tests.

```bash
npm install
npm start            # run the app
npm run selftest     # data layer: seed, CRUD, recurrence, blockers, milestones, ICS, calendar copies, sessions, review, reset
npm run smoke        # UI: every view, task dialog, calendar modal, drag & drop targets, focus dial, heatmap
```

Packaging uses electron-builder:

```bash
npm install --no-save electron-builder resedit
npx electron-builder --linux AppImage --win portable --x64
```

On Linux, the Windows build does not need Wine: `build/afterPack.js` writes the icon and version info with `resedit` (`win.signAndEditExecutable: false`). The artifacts land in `dist/`.

## Project layout

```
main.js            Electron main process, window, self tests
preload.js         narrow contextBridge API
src/db.js          SQLite schema, queries, quest hours, recurrence, blockers
src/ics.js         iCalendar parser (events, todos, recurrence)
src/caldav.js      CalDAV client (REPORT, PUT/DELETE, ETag conflicts)
src/ipc.js         IPC handlers, calendar import, CalDAV sync, manual sessions
renderer/          UI shell, design system, i18n (EN/DE), views, drag & drop
assets/horvian.svg app icon
build/             icon and packaging resources
install.sh         local Linux install into ~/.local/share/horvian
screenshots/       screenshots used by this README
releases/          built installers for the GitHub release (not committed)
```

## Scope and limits

Not included on purpose: cloud sync, accounts, telemetry, mobile apps, CalDAV discovery and invitations, multiple week-start variants. Horvian is built for a local desktop workflow.

ICS calendars are read-only. Only CalDAV sources with *write tasks* enabled are written back, and a local task always wins over a remote edit.

Horvian is an independent implementation of common productivity features (today view, week plan, focus timer, quest hours, weekly review). It contains no code, assets or trademarks taken from another product.

## License

[CC BY-NC-SA 4.0](LICENSE) — Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International.

- **Attribution:** © 2026 [Natrium11-sudo](https://github.com/Natrium11-sudo). Keep this notice when sharing or adapting the work.
- **NonCommercial:** no commercial use, including commercial distribution or products built on top of it.
- **ShareAlike:** adaptations must be shared under the same license.

Note: because commercial use is excluded, this is a source-available license, not an OSI-certified "open source" license. Creative Commons does not recommend CC licenses for software; [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/) is a software-specific alternative if you prefer to switch later.
