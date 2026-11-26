# Horvian 1.3.0

First packaged release: a Windows portable executable and a Linux AppImage of the local-first quest and focus tracker.

## Downloads

| Platform | File |
| --- | --- |
| Windows 10/11 (x64) — installer | `Horvian-1.3.0-win-x64-setup.exe` |
| Windows 10/11 (x64) — portable | `Horvian-1.3.0-win-x64.exe` |
| Linux (x86_64) — package | `Horvian-1.3.0-linux-x86_64.deb` |
| Linux (x86_64) — portable | `Horvian-1.3.0-linux-x86_64.AppImage` |

Check the files against `SHA256SUMS.txt`:

```bash
sha256sum -c SHA256SUMS.txt
```

## Highlights

- **Today** — daily plan with times and priorities, quick add, inbox, quest hours, daily goal, streak and 7-day history.
- **Quests** — milestones, target progress, weekly hours and linked tasks.
- **Week plan** — backlog plus seven days, drag & drop, timed and high-priority tasks first.
- **Animated copy by right-click** — a copy lifts off the task, follows the pointer and lands on any day, month cell or week slot. A trash bin slides in at the right edge; dropping the copy there deletes the original task.
- **Calendar** — month grid and week view with real time blocks, event copying that leaves imported events untouched, local copies you can move and delete, and task drops with 15-minute precision.
- **Stable event toggles** — hiding calendars or external events keeps the toolbar and grid height unchanged. Hidden sources are struck through, and the month rows keep a fixed height with a "+n more" entry.
- **Focus** — aurora view, large dial, remaining time, expected end, 15/25/45/60/custom durations.
- **Review** — weekly stats, hours per quest, focus heatmap, editable manual sessions and a reflection form.
- **Settings** — seven themes plus System, English/German, daily goal, JSON export/import, calendar management, data folder and reset.
- **Command palette** — `Ctrl/⌘ K` for actions, navigation, tasks and quests.

## Screenshots

All screenshots are rendered from the real UI with demo data.

| Today | New task |
| --- | --- |
| ![Today](screenshots/01-today.png) | ![New task dialog](screenshots/02-new-task.png) |

| Quests | Quest detail |
| --- | --- |
| ![Quests](screenshots/03-quests.png) | ![Quest detail](screenshots/04-quest-detail.png) |

| Week plan | Copy and trash bin |
| --- | --- |
| ![Week plan](screenshots/05-week-plan.png) | ![Copy and trash](screenshots/06-copy-and-trash.png) |

| Calendar month | Calendar week |
| --- | --- |
| ![Calendar month](screenshots/07-calendar-month.png) | ![Calendar week](screenshots/09-calendar-week.png) |

| Focus session | Weekly review |
| --- | --- |
| ![Focus session](screenshots/10-focus-session.png) | ![Weekly review](screenshots/11-weekly-review.png) |

| Settings | Light theme |
| --- | --- |
| ![Settings](screenshots/12-settings.png) | ![Light theme](screenshots/14-light-today.png) |

| Connect a calendar | Command palette |
| --- | --- |
| ![Connect a calendar](screenshots/08-calendar-connect.png) | ![Command palette](screenshots/15-command-palette.png) |

## Install

**Windows:** run `Horvian-1.3.0-win-x64-setup.exe` for a real installation (Start menu, desktop shortcut, uninstall in *Apps & features*, per-user, no admin rights). Alternatively run `Horvian-1.3.0-win-x64.exe` as a portable app. Both builds are unsigned, so SmartScreen may warn — choose **More info → Run anyway**.

**Linux (Debian/Ubuntu):**

```bash
sudo apt install ./Horvian-1.3.0-linux-x86_64.deb
```

**Linux (any distro, portable):**

```bash
chmod +x Horvian-1.3.0-linux-x86_64.AppImage
./Horvian-1.3.0-linux-x86_64.AppImage
```

Without FUSE:

```bash
./Horvian-1.3.0-linux-x86_64.AppImage --appimage-extract-and-run
```

Data is stored in the per-user app data folder (`%APPDATA%\Horvian\horvian.db`, `~/.config/Horvian/horvian.db`). Nothing leaves the machine unless you add a calendar link.

## Known limitations

- Binaries are not code-signed. Windows and macOS may warn; macOS builds are not provided yet.
- No auto-update and no crash reporting.
- CalDAV sync was verified against a local CalDAV-compatible mock server. A live test against iCloud or Nextcloud is still open.
- ICS calendars are read-only; only CalDAV sources with *write tasks* enabled are written back.
- Calendar discovery (`well-known`, `PROPFIND`) and invitations are not implemented.

## Validation

- `npm run selftest` — data layer, calendar parsing, copies, sessions, review, timer, reset.
- `npm run smoke` — every view, dialogs, drag & drop targets, copy/trash flow, calendar layout stability, focus dial, heatmap.
- The packaged AppImage was checked with `--selftest`.
- Screenshots in the README were rendered from the real UI with demo data.
