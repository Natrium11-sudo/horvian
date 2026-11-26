'use strict';

const { app, BrowserWindow, Menu, nativeTheme } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { createStore } = require('./src/db');
const { registerIpc, normalizeCalendarUrl } = require('./src/ipc');
const { parseIcs } = require('./src/ics');

const isSelfTest = process.argv.includes('--selftest');
const isSmoke = process.argv.includes('--smoke');
const isDev = !app.isPackaged;

if (isSelfTest || isSmoke) {
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), isSmoke ? 'horvian-smoke-' : 'horvian-selftest-')));
}
app.setName('Horvian');

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('class', 'Horvian');
  app.setDesktopName?.('horvian.desktop');
}

let store = null;
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1000,
    minHeight: 680,
    show: false,
    title: 'Horvian',
    backgroundColor: '#0f110c',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  if (isSmoke) {
    mainWindow.webContents.on('console-message', (...args) => {
      const detail = args.find((arg) => arg && typeof arg === 'object' && 'message' in arg);
      if (detail) console.log(`renderer[${detail.level}]: ${detail.message}`);
      else if (args.length > 2) console.log(`renderer[${args[1]}]: ${args[2]}`);
    });

    const smokeTimeout = setTimeout(() => {
      console.error('SMOKE TIMEOUT');
      app.exit(2);
    }, 20000);

    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        const result = await mainWindow.webContents.executeJavaScript(`(async () => {
          await new Promise((resolve) => setTimeout(resolve, 800));
          const out = {};
          out.title = document.title;
          out.theme = document.documentElement.dataset.theme;
          out.nav = document.querySelectorAll('.nav-item').length;
          out.heading = document.querySelector('.page-title')?.textContent || '';
          out.tasks = document.querySelectorAll('.task').length;
          out.onboarding = Boolean(document.querySelector('.onboarding'));
          out.timedTask = document.querySelectorAll('.task-clock').length;

          document.getElementById('new-task-btn')?.click();
          await new Promise((resolve) => setTimeout(resolve, 80));
          const form = document.querySelector('form[data-form="task-new"]');
          if (form) {
            form.querySelector('input[name="title"]').value = 'Smoke test task';
            form.querySelector('input[name="scheduledTime"]').value = '09:30';
            form.querySelector('select[name="priority"]').value = 'high';
            form.requestSubmit();
          }
          await new Promise((resolve) => setTimeout(resolve, 350));
          out.createdTasks = document.querySelectorAll('.task').length;
          out.timedTask = document.querySelectorAll('.task-clock').length;
          out.modalClosed = !document.querySelector('.modal');

          document.querySelector('[data-route="quests"]')?.click();
          out.quests = document.querySelectorAll('.quest-card').length;
          document.querySelector('.quest-card')?.click();
          await new Promise((resolve) => setTimeout(resolve, 120));
          out.milestoneForm = Boolean(document.querySelector('form[data-form="milestone-add"]'));
          out.milestones = document.querySelectorAll('.milestone').length;
          document.querySelector('.modal [data-close]')?.click();
          document.querySelector('[data-route="plan"]')?.click();
          out.days = document.querySelectorAll('.day-col').length;
          out.chips = document.querySelectorAll('.chip').length;

          // Ctrl-drag on the week board must duplicate, not move.
          out.copyBefore = document.querySelectorAll('.chip').length;
          const copySource = document.querySelector('.chip');
          const copySourceTitle = copySource?.querySelector('.chip-title')?.textContent || '';
          const copyCols = Array.from(document.querySelectorAll('.day-col[data-drop]'));
          const copyTarget = copyCols.find((col) => !col.contains(copySource)) || copyCols[0];
          const copyDay = copyTarget?.dataset.drop || '';
          const copyTransfer = new DataTransfer();
          copySource?.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: copyTransfer }));
          copyTarget?.dispatchEvent(
            new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: copyTransfer })
          );
          copyTarget?.dispatchEvent(
            new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: copyTransfer, ctrlKey: true })
          );
          await new Promise((resolve) => setTimeout(resolve, 450));
          out.copyAfter = document.querySelectorAll('.chip').length;
          out.copyCopied = Array.from(
            document.querySelectorAll('[data-drop="' + copyDay + '"] .chip-title')
          ).some((element) => element.textContent === copySourceTitle);

          // Right-click lifts an animated copy; a click on a day places it.
          out.ctxBefore = document.querySelectorAll('.chip').length;
          const ctxSource = document.querySelector('.chip');
          const ctxSourceTitle = ctxSource?.querySelector('.chip-title')?.textContent || '';
          const ctxBox = ctxSource?.getBoundingClientRect();
          ctxSource?.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: (ctxBox?.left || 0) + 12,
              clientY: (ctxBox?.top || 0) + 12,
            })
          );
          await new Promise((resolve) => setTimeout(resolve, 80));
          out.ctxGhost = Boolean(document.querySelector('.copy-ghost'));
          out.ctxHint = Boolean(document.querySelector('.copy-hint'));
          const ctxCols = Array.from(document.querySelectorAll('.day-col[data-drop]'));
          const ctxToday = document.querySelector('.day-col.today');
          const ctxTarget =
            ctxCols.find((col) => col !== ctxToday && !col.contains(ctxSource)) ||
            ctxCols.find((col) => col !== ctxToday) ||
            ctxCols[0];
          const ctxDay = ctxTarget?.dataset.drop || '';
          ctxTarget?.dispatchEvent(
            new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              clientX: ctxTarget.getBoundingClientRect().left + ctxTarget.getBoundingClientRect().width / 2,
              clientY: ctxTarget.getBoundingClientRect().top + 30,
            })
          );
          await new Promise((resolve) => setTimeout(resolve, 500));
          out.ctxAfter = document.querySelectorAll('.chip').length;
          out.ctxGhostGone = !document.querySelector('.copy-ghost');
          out.ctxCopied = Array.from(
            document.querySelectorAll('[data-drop="' + ctxDay + '"] .chip-title')
          ).some((element) => element.textContent === ctxSourceTitle);

          // Dropping the lifted copy on the trash bin deletes the task.
          out.trashBefore = document.querySelectorAll('.chip').length;
          const trashSource = Array.from(document.querySelectorAll('.chip')).find(
            (chip) => !chip.closest('.day-col')?.classList.contains('today')
          );
          const trashId = trashSource?.dataset.taskId || '';
          const trashSourceBox = trashSource?.getBoundingClientRect();
          trashSource?.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true,
              cancelable: true,
              clientX: (trashSourceBox?.left || 0) + 10,
              clientY: (trashSourceBox?.top || 0) + 10,
            })
          );
          await new Promise((resolve) => setTimeout(resolve, 80));
          const trashEl = document.querySelector('[data-copy-trash]');
          out.trashVisible = Boolean(trashEl);
          const trashBox = trashEl?.getBoundingClientRect();
          const trashX = (trashBox?.left || 0) + (trashBox?.width || 0) / 2;
          const trashY = (trashBox?.top || 0) + (trashBox?.height || 0) / 2;
          document.dispatchEvent(
            new PointerEvent('pointermove', { bubbles: true, clientX: trashX, clientY: trashY })
          );
          await new Promise((resolve) => setTimeout(resolve, 60));
          out.trashTargeted = Boolean(trashEl?.classList.contains('copy-target'));
          trashEl?.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, clientX: trashX, clientY: trashY })
          );
          await new Promise((resolve) => setTimeout(resolve, 600));
          out.trashAfter = document.querySelectorAll('.chip').length;
          out.trashGone = !document.querySelector('[data-copy-trash]') && !document.querySelector('.copy-ghost');
          out.trashDeleted = trashId
            ? !document.querySelector('[data-task-id="' + trashId + '"]')
            : false;

          document.querySelector('[data-route="calendar"]')?.click();
          out.calendar = document.querySelectorAll('.cal-cell').length;
          out.calConnect = document.querySelectorAll('[data-action="calendar-connect"]').length;
          out.calendarItems = document.querySelectorAll('.cal-item').length;
          out.monthDropZones = document.querySelectorAll('[data-drop-month]').length;
          out.calDragHint = Boolean(document.querySelector('.cal-drag-hint'));

          // Hiding events must not resize the toolbar or the month grid.
          const calToolbarHeight = Math.round(
            document.querySelector('.cal-toolbar').getBoundingClientRect().height
          );
          const calGridHeight = Math.round(
            document.querySelector('.cal-grid').getBoundingClientRect().height
          );
          document.querySelector('[data-action="toggle-external-events"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 350));
          out.hiddenToolbarStable =
            Math.round(document.querySelector('.cal-toolbar').getBoundingClientRect().height) ===
            calToolbarHeight;
          out.hiddenGridStable =
            Math.round(document.querySelector('.cal-grid').getBoundingClientRect().height) === calGridHeight;
          document.querySelector('[data-action="toggle-external-events"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 350));

          document.querySelector('[data-action="calendar-connect"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 120));
          out.calModal = Boolean(document.querySelector('form[data-form="calendar-url"]'));
          out.caldavForm = Boolean(document.querySelector('form[data-form="caldav"]'));
          document.querySelector('.modal [data-close]')?.click();
          document.querySelector('[data-action="cal-mode"][data-mode="week"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 200));
          out.weekColumns = document.querySelectorAll('.week-col').length;
          out.weekBlocks = document.querySelectorAll('.week-block').length;
          out.weekHead = Boolean(document.querySelector('.week-day-head'));
          out.modeSwitch = Boolean(document.querySelector('[data-action="cal-mode"][data-mode="month"]'));
          out.allDayDropZones = document.querySelectorAll('[data-drop-allday]').length;

          // Hiding a calendar must keep the week grid at the same height.
          const weekHeight = Math.round(
            document.querySelector('.week-columns').getBoundingClientRect().height
          );
          document.querySelector('.cal-source-eye')?.click();
          await new Promise((resolve) => setTimeout(resolve, 350));
          out.hiddenWeekStable =
            Math.round(document.querySelector('.week-columns').getBoundingClientRect().height) === weekHeight;
          document.querySelector('.cal-source-eye')?.click();
          await new Promise((resolve) => setTimeout(resolve, 350));

          document.querySelector('[data-route="focus"]')?.click();
          out.focusPicks = document.querySelectorAll('.pick-row').length;
          document.querySelector('.pick-row')?.click();
          document.querySelector('[data-action="start-focus"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 450));
          out.running = Boolean(document.querySelector('.focus-ring'));
          out.focusDial = Boolean(document.querySelector('.dial-value'));
          out.clock = document.querySelector('[data-live="focus-time"]')?.textContent || '';
          document.querySelector('[data-action="stop-save"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 350));
          out.sessions = document.querySelectorAll('.session-row').length;

          document.querySelector('[data-route="review"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 300));
          out.review = document.querySelectorAll('.stat-value').length;
          out.heatBars = document.querySelectorAll('.heat-bar').length;
          document.querySelector('[data-action="new-entry"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 120));
          out.sessionForm = Boolean(document.querySelector('form[data-form="entry-save"]'));
          document.querySelector('.modal [data-close]')?.click();
          document.getElementById('settings-btn')?.click();
          out.settings = document.querySelectorAll('.settings-block').length;
          out.themeCards = document.querySelectorAll('.theme-card').length;
          document.querySelector('[data-action="set-theme"][data-value="ember"]')?.click();
          await new Promise((resolve) => setTimeout(resolve, 300));
          out.themeApplied = document.documentElement.dataset.theme;
          out.toasts = document.querySelectorAll('.toast.error').length;
          document.querySelector('[data-route="today"]')?.click();
          return out;
        })()`);
        console.log('SMOKE ' + JSON.stringify(result));
        clearTimeout(smokeTimeout);
        const ok =
          result.nav === 6 &&
          result.heading.length > 0 &&
          result.tasks > 0 &&
          result.quests > 0 &&
          result.days === 7 &&
          result.calendar === 42 &&
          result.calConnect >= 1 &&
          result.calendarItems > 0 &&
          result.monthDropZones === 42 &&
          result.calDragHint &&
          result.calModal &&
          result.milestoneForm &&
          result.milestones >= 2 &&
          result.focusPicks > 0 &&
          result.focusDial &&
          result.createdTasks >= 4 &&
          result.modalClosed &&
          result.running &&
          result.sessions >= 1 &&
          result.timedTask >= 1 &&
          result.settings === 5 &&
          result.caldavForm &&
          result.weekColumns === 7 &&
          result.weekBlocks >= 1 &&
          result.weekHead &&
          result.modeSwitch &&
          result.allDayDropZones === 7 &&
          result.hiddenToolbarStable &&
          result.hiddenGridStable &&
          result.hiddenWeekStable &&
          result.copyAfter === result.copyBefore + 1 &&
          result.copyCopied &&
          result.ctxGhost &&
          result.ctxHint &&
          result.ctxGhostGone &&
          result.ctxAfter === result.ctxBefore + 1 &&
          result.ctxCopied &&
          result.trashVisible &&
          result.trashTargeted &&
          result.trashGone &&
          result.trashDeleted &&
          result.trashAfter === result.trashBefore - 1 &&
          result.focusPicks === result.createdTasks &&
          result.heatBars === 24 &&
          result.sessionForm &&
          result.themeCards === 8 &&
          result.themeApplied === 'ember' &&
          result.toasts === 0;
        setTimeout(() => app.exit(ok ? 0 : 1), 150);
      } catch (error) {
        console.error('SMOKE FAILED', error);
        clearTimeout(smokeTimeout);
        app.exit(1);
      }
    });
  }

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function runSelfTest() {
  let failures = 0;
  const check = (label, condition) => {
    if (!condition) {
      failures += 1;
      console.error(`FAIL ${label}`);
    } else {
      console.log(`ok   ${label}`);
    }
  };

  try {
    const testStore = createStore(path.join(app.getPath('userData'), 'horvian.db'));
    testStore.seed('en');
    let snap = testStore.snapshot();
    check('seed creates quests', snap.quests.length === 2);
    check('seed creates tasks', snap.tasks.length >= 5);
    check('seed creates milestones', snap.milestones.length >= 2);
    check('quest hours are numeric', typeof snap.quests[0].hoursTotal === 'number');

    const questId = testStore.createQuest({ title: 'Selftest quest', targetHours: 3, color: 'amber' });
    const taskId = testStore.createTask({ title: 'Selftest task', questId, scheduledDate: snap.today, estimateMinutes: 30 });
    testStore.updateTask(taskId, { status: 'done' });
    snap = testStore.snapshot();
    check('task completion is reflected', snap.stats.doneToday >= 1);

    const timedTaskId = testStore.createTask({
      title: 'Timed task',
      questId,
      scheduledDate: snap.today,
      scheduledTime: '09:30',
      estimateMinutes: 45,
      priority: 'high',
    });
    snap = testStore.snapshot();
    const timedTask = snap.tasks.find((task) => task.id === timedTaskId);
    check('task time and priority are stored', timedTask?.scheduled_time === '09:30' && timedTask?.priority === 'high');

    const blockerId = testStore.createTask({ title: 'Blocker task', questId, scheduledDate: snap.today });
    const blockedId = testStore.createTask({
      title: 'Blocked task',
      questId,
      scheduledDate: snap.today,
      blockedBy: blockerId,
    });
    snap = testStore.snapshot();
    const blockedTask = snap.tasks.find((task) => task.id === blockedId);
    check('blocked task is flagged', blockedTask?.blocked === true && blockedTask?.blockedByTitle === 'Blocker task');
    let blockedError = null;
    try {
      testStore.updateTask(blockedId, { status: 'done' });
    } catch (error) {
      blockedError = error.message;
    }
    check('blocked task cannot be completed', Boolean(blockedError));
    testStore.updateTask(blockerId, { status: 'done' });
    snap = testStore.snapshot();
    check('blocked task unblocks when the blocker completes', snap.tasks.find((task) => task.id === blockedId)?.blocked === false);
    let loopError = null;
    try {
      testStore.updateTask(blockerId, { blockedBy: blockedId });
    } catch (error) {
      loopError = error.message;
    }
    check('dependency loops are rejected', Boolean(loopError));
    testStore.updateTask(blockedId, { status: 'done' });

    const recurringId = testStore.createTask({
      title: 'Recurring selftest',
      questId,
      scheduledDate: snap.today,
      scheduledTime: '07:00',
      recurrence: 'weekly',
    });
    testStore.updateTask(recurringId, { status: 'done' });
    snap = testStore.snapshot();
    const recurring = snap.tasks.filter((task) => task.title === 'Recurring selftest');
    check(
      'recurring task spawns the next occurrence',
      recurring.length === 2 &&
        recurring.some(
          (task) =>
            task.status === 'open' &&
            task.scheduled_date === testStore._helpers.addDays(snap.today, 7) &&
            task.scheduled_time === '07:00' &&
            task.recurrence === 'weekly'
        )
    );

    const milestoneId = testStore.createMilestone({ questId, title: 'Ship the thing', dueDate: snap.today });
    testStore.updateMilestone(milestoneId, { status: 'done' });
    snap = testStore.snapshot();
    check('milestones are stored and completed', snap.milestones.find((item) => item.id === milestoneId)?.status === 'done');
    check('quest counts milestones', snap.quests.find((quest) => quest.id === questId)?.milestonesDone >= 1);

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'X-WR-CALNAME:Test Calendar',
      'BEGIN:VEVENT',
      'UID:evt-1',
      'SUMMARY:Design review',
      'DTSTART:20260115T100000Z',
      'DTEND:20260115T113000Z',
      'LOCATION:Studio',
      'DESCRIPTION:Review the new flow',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:evt-2',
      'SUMMARY:Weekly sync',
      'DTSTART:20260115T140000Z',
      'DTEND:20260115T143000Z',
      'RRULE:FREQ=WEEKLY;COUNT=3',
      'END:VEVENT',
      'BEGIN:VTODO',
      'UID:todo-1',
      'SUMMARY:Send invoice',
      'DUE;VALUE=DATE:20260120',
      'END:VTODO',
      'END:VCALENDAR',
    ].join('\r\n');
    const parsed = parseIcs(ics, new Date('2026-01-14T00:00:00Z'));
    check('ics reads the calendar name', parsed.calendarName === 'Test Calendar');
    check('ics parses events and recurrences', parsed.events.filter((event) => event.kind === 'event').length >= 4);
    check('ics parses imported tasks', parsed.events.some((event) => event.kind === 'task' && event.title === 'Send invoice'));

    check('webcal links become https', normalizeCalendarUrl('webcal://p159-caldav.icloud.com/published/2/abc') === 'https://p159-caldav.icloud.com/published/2/abc');
    check('webcals links become https', normalizeCalendarUrl('  WEBCALS://example.com/cal.ics  ') === 'https://example.com/cal.ics');
    check('https links stay untouched', normalizeCalendarUrl('https://example.com/cal.ics') === 'https://example.com/cal.ics');

    const sourceId = testStore.addCalendarSource({ name: 'Test', kind: 'url', url: 'https://example.com/cal.ics', color: 'sky' });
    const importedEvents = testStore.replaceCalendarEvents(sourceId, parsed.events);
    snap = testStore.snapshot();
    check('calendar events are stored', importedEvents >= 4 && snap.calendarEvents.length >= 4);
    check('calendar source is listed', snap.calendarSources.some((source) => source.id === sourceId && source.eventCount >= 4));

    const calendarEvent = snap.calendarEvents.find((event) => event.kind === 'event');
    const convertedId = testStore.convertEventToTask(calendarEvent.id, { questId, estimateMinutes: 30 });
    snap = testStore.snapshot();
    const convertedTask = snap.tasks.find((task) => task.id === convertedId);
    check('event becomes a scheduled task', Boolean(convertedTask) && convertedTask.scheduled_time?.length === 5 && convertedTask.estimate_minutes === 30);
    check('event keeps a link to its task', snap.calendarEvents.find((event) => event.id === calendarEvent.id)?.converted_task_id === convertedId);

    const copyId = testStore.copyEvent(calendarEvent.id, { date: '2026-02-03', time: '15:45', allDay: false });
    snap = testStore.snapshot();
    const copiedEvent = snap.calendarEvents.find((event) => event.id === copyId);
    check(
      'event copies become independent local events',
      copiedEvent?.source_id === null &&
        copiedEvent.title === calendarEvent.title &&
        copiedEvent.location === calendarEvent.location &&
        copiedEvent.all_day === 0 &&
        testStore._helpers.localDate(new Date(copiedEvent.starts_at)) === '2026-02-03' &&
        new Date(copiedEvent.starts_at).getHours() === 15 &&
        new Date(copiedEvent.starts_at).getMinutes() === 45
    );
    check(
      'copying an event keeps the original intact',
      snap.calendarEvents.find((event) => event.id === calendarEvent.id)?.converted_task_id === convertedId
    );
    testStore.replaceCalendarEvents(sourceId, parsed.events);
    snap = testStore.snapshot();
    check('event copies survive a source sync', snap.calendarEvents.some((event) => event.id === copyId));
    testStore.moveLocalEvent(copyId, { date: '2026-02-05', time: '11:15', allDay: false });
    snap = testStore.snapshot();
    const movedEvent = snap.calendarEvents.find((event) => event.id === copyId);
    check(
      'local event copies can be moved',
      testStore._helpers.localDate(new Date(movedEvent.starts_at)) === '2026-02-05' &&
        new Date(movedEvent.starts_at).getHours() === 11 &&
        new Date(movedEvent.starts_at).getMinutes() === 15
    );
    const allDayCopyId = testStore.copyEvent(calendarEvent.id, { date: '2026-02-07', allDay: true });
    snap = testStore.snapshot();
    check(
      'event copies can become all-day',
      snap.calendarEvents.find((event) => event.id === allDayCopyId)?.all_day === 1
    );
    testStore.deleteLocalEvent(copyId);
    testStore.deleteLocalEvent(allDayCopyId);
    snap = testStore.snapshot();
    check(
      'local event copies can be deleted',
      !snap.calendarEvents.some((event) => event.id === copyId || event.id === allDayCopyId)
    );
    let importedMoveError = null;
    try {
      testStore.moveLocalEvent(calendarEvent.id, { date: '2026-02-06' });
    } catch (error) {
      importedMoveError = error.message;
    }
    check('imported events cannot be moved directly', Boolean(importedMoveError));

    testStore.setEventHidden(calendarEvent.id, true);
    snap = testStore.snapshot();
    check('events can be hidden', snap.calendarEvents.find((event) => event.id === calendarEvent.id)?.hidden === 1);
    check(
      'hidden events are not counted for their source',
      snap.calendarSources.find((source) => source.id === sourceId)?.eventCount ===
        snap.calendarEvents.filter((event) => event.source_id === sourceId && !event.hidden).length
    );
    testStore.replaceCalendarEvents(sourceId, parsed.events);
    snap = testStore.snapshot();
    check('hidden events survive a sync', snap.calendarEvents.find((event) => event.id === calendarEvent.id)?.hidden === 1);
    testStore.showAllEvents();
    snap = testStore.snapshot();
    check('hidden events can be shown again', snap.calendarEvents.every((event) => !event.hidden));

    testStore.setCalendarSourceHidden(sourceId, true);
    snap = testStore.snapshot();
    check('calendar source can be hidden', snap.calendarSources.find((source) => source.id === sourceId)?.hidden === 1);
    testStore.replaceCalendarEvents(sourceId, parsed.events);
    snap = testStore.snapshot();
    check(
      'hidden calendar source survives a sync',
      snap.calendarSources.find((source) => source.id === sourceId)?.hidden === 1
    );
    testStore.setCalendarSourceHidden(sourceId, false);

    const secureSource = testStore.addCalendarSource({
      name: 'CalDAV selftest',
      kind: 'caldav',
      url: 'https://example.com/dav/calendar/',
      username: 'alice',
      secret: 'enc:topsecret',
      pushTasks: true,
    });
    snap = testStore.snapshot();
    const secure = snap.calendarSources.find((source) => source.id === secureSource);
    check(
      'caldav source hides its secret',
      Boolean(secure) && secure.secret === undefined && secure.username === 'alice' && secure.push_tasks === 1
    );
    const secureExport = testStore.exportData();
    check('export omits calendar secrets', secureExport.calendarSources.every((source) => source.secret === undefined));
    testStore.saveCalDavLink({ taskId: timedTaskId, sourceId: secureSource, href: 'https://example.com/dav/calendar/x.ics', etag: '"a"' });
    const links = testStore.calDavLinks(secureSource);
    check('caldav links are stored', links.length === 1 && links[0].task_id === timedTaskId && links[0].etag === '"a"');
    testStore.removeCalDavLink(timedTaskId);
    check('caldav links can be removed', testStore.calDavLinks(secureSource).length === 0);

    const importedCounts = testStore.importData({
      quests: [
        {
          id: 'imported-quest',
          title: 'Imported quest',
          description: '',
          color: 'mint',
          target_hours: null,
          status: 'active',
          due_date: null,
          sort_order: 90,
          created_at: new Date().toISOString(),
        },
      ],
      tasks: [
        {
          id: 'imported-task',
          quest_id: 'imported-quest',
          title: 'Imported task',
          notes: '',
          status: 'open',
          scheduled_date: null,
          scheduled_time: '08:00',
          priority: 'normal',
          estimate_minutes: 15,
          sort_order: 0,
          created_at: new Date().toISOString(),
          completed_at: null,
        },
      ],
    });
    snap = testStore.snapshot();
    check('backup import merges records', importedCounts.quests === 1 && snap.quests.some((quest) => quest.id === 'imported-quest'));

    testStore.startTimer({ taskId, plannedMinutes: 25 });
    snap = testStore.snapshot();
    check('timer starts', Boolean(snap.running) && snap.running.task_id === taskId);
    await new Promise((resolve) => setTimeout(resolve, 40));
    testStore.stopTimer({});
    snap = testStore.snapshot();
    check('timer stops', snap.running === null);
    check('entry is stored', snap.entries.some((entry) => entry.task_id === taskId && entry.ended_at));

    const manualId = testStore.addManualEntry({
      taskId: timedTaskId,
      date: snap.today,
      startTime: '06:15',
      minutes: 45,
    });
    snap = testStore.snapshot();
    const manual = snap.entries.find((entry) => entry.id === manualId);
    check(
      'manual session is stored',
      manual?.kind === 'manual' &&
        Math.round((Date.parse(manual.ended_at) - Date.parse(manual.started_at)) / 60000) === 45 &&
        new Date(manual.started_at).getHours() === 6
    );
    const heatEntryId = testStore.addManualEntry({
      taskId: timedTaskId,
      date: testStore._helpers.addDays(snap.today, -1),
      startTime: '12:00',
      minutes: 60,
    });
    snap = testStore.snapshot();
    check(
      'focus heatmap has 24 hours and data',
      Array.isArray(snap.stats.focusByHour) &&
        snap.stats.focusByHour.length === 24 &&
        snap.stats.focusByHour[12] > 0 &&
        snap.stats.focusByHour.reduce((sum, seconds) => sum + seconds, 0) > 0
    );
    testStore.deleteManualEntry(heatEntryId);
    testStore.updateManualEntry(manualId, {
      taskId: timedTaskId,
      date: snap.today,
      startTime: '06:30',
      minutes: 30,
    });
    snap = testStore.snapshot();
    const corrected = snap.entries.find((entry) => entry.id === manualId);
    check(
      'manual session can be corrected',
      Math.round((Date.parse(corrected.ended_at) - Date.parse(corrected.started_at)) / 60000) === 30 &&
        new Date(corrected.started_at).getMinutes() === 30
    );

    testStore.reorderTasks(snap.today, [taskId]);
    const reviewWeek = testStore.saveReview({ weekStart: snap.today, wins: 'shipped', rating: 4 });
    snap = testStore.snapshot();
    check('review is saved', snap.reviews.some((review) => review.week_start === reviewWeek && review.wins === 'shipped'));

    const week = testStore.weekStats(snap.today);
    check('week stats include quests', Array.isArray(week.byQuest) && week.byQuest.length >= 3);
    check('week stats count sessions', week.sessions >= 1);
    check(
      'week stats include sessions for editing',
      Array.isArray(week.entries) && week.entries.some((entry) => entry.id === manualId && entry.kind === 'manual')
    );
    testStore.deleteManualEntry(manualId);
    snap = testStore.snapshot();
    check('manual session can be deleted', !snap.entries.some((entry) => entry.id === manualId));

    const exported = testStore.exportData();
    check('export contains tables', exported.quests.length >= 3 && exported.timeEntries.length >= 1);
    check('export contains calendar data', exported.calendarSources.length >= 1 && exported.calendarEvents.length >= 4);
    check('export contains milestones', exported.milestones.length >= 1);

    testStore.setSettings({ theme: 'light', language: 'de', hideExternalEvents: true });
    snap = testStore.snapshot();
    check(
      'settings persist',
      snap.settings.theme === 'light' && snap.settings.language === 'de' && snap.settings.hideExternalEvents === true
    );

    testStore.resetData();
    snap = testStore.snapshot();
    check(
      'reset clears data',
      snap.quests.length === 0 &&
        snap.tasks.length === 0 &&
        snap.entries.length === 0 &&
        snap.milestones.length === 0 &&
        snap.calendarEvents.length === 0 &&
        snap.calendarSources.length === 0
    );

    testStore.close();
    fs.rmSync(app.getPath('userData'), { recursive: true, force: true });
  } catch (error) {
    failures += 1;
    console.error('SELFTEST ERROR', error);
  }

  if (failures === 0) console.log('SELFTEST OK');
  else console.error(`SELFTEST FAILED (${failures})`);
  app.exit(failures === 0 ? 0 : 1);
}

const hasLock = isSelfTest || app.requestSingleInstanceLock();

if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    if (isSelfTest) {
      runSelfTest();
      return;
    }

    nativeTheme.themeSource = 'dark';
    Menu.setApplicationMenu(null);

    store = createStore(path.join(app.getPath('userData'), 'horvian.db'));
    const settings = store.snapshot().settings;
    if (!settings.onboarded) {
      const detected = app.getLocale().toLowerCase().startsWith('de') ? 'de' : 'en';
      store.setSettings({ language: detected });
    }
    store.seed(store.snapshot().settings.language || 'en');
    registerIpc(store);

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    if (store) {
      try {
        store.close();
      } catch {
        /* already closed */
      }
      store = null;
    }
  });
}

if (isDev && !isSelfTest) {
  // Keep devtools available, but never expose remote content.
  app.commandLine.appendSwitch('disable-http-cache');
}
