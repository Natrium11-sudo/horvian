'use strict';

const { ipcMain, dialog, shell, app, safeStorage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { parseIcs } = require('./ics');
const { CALENDAR_COLORS } = require('./db');
const { pullCalDav, putTaskEvent, deleteTaskEvent } = require('./caldav');

const MAX_CALENDAR_BYTES = 8 * 1024 * 1024;

// Passwords never leave the main process. When the OS keyring is available they
// are encrypted with safeStorage; otherwise they are stored base64-encoded (the
// README says so plainly) so CalDAV still works on minimal Linux setups.
async function protectSecret(value) {
  const text = String(value || '');
  if (!text) return null;
  try {
    if (await safeStorage.isAsyncEncryptionAvailable()) {
      const encrypted = await safeStorage.encryptStringAsync(text);
      return `enc:${encrypted.toString('base64')}`;
    }
  } catch {
    /* fall through */
  }
  return `b64:${Buffer.from(text, 'utf8').toString('base64')}`;
}

async function revealSecret(value) {
  const text = String(value || '');
  if (!text) return '';
  try {
    if (text.startsWith('enc:')) {
      const decrypted = await safeStorage.decryptStringAsync(Buffer.from(text.slice(4), 'base64'));
      return decrypted.result;
    }
    if (text.startsWith('b64:')) return Buffer.from(text.slice(4), 'base64').toString('utf8');
  } catch {
    return '';
  }
  return '';
}

// Apple/iCloud and other providers hand out subscription links as webcal://.
// They are plain https feeds underneath, so the scheme is rewritten before loading.
function normalizeCalendarUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/^webcals?:\/\//i, 'https://');
}

function registerIpc(store) {
  let lastWeek = null;

  const reply = () => {
    const snapshot = store.snapshot(lastWeek);
    lastWeek = snapshot.weekStart;
    return snapshot;
  };

  const nextColor = () => CALENDAR_COLORS[store.snapshot().calendarSources.length % CALENDAR_COLORS.length];

  const readCalendarFile = (filePath) => {
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_CALENDAR_BYTES) throw new Error('Calendar file is too large');
    return fs.readFileSync(filePath, 'utf8');
  };

  async function syncCalDav(source) {
    const password = await revealSecret(source.secret);
    if (!password) throw new Error('CalDAV password is missing. Reconnect the calendar.');
    const events = await pullCalDav(source, password);
    const imported = store.replaceCalendarEvents(source.id, events);
    let pushed = 0;
    let removed = 0;
    if (source.push_tasks) {
      for (const link of store.calDavLinks(source.id)) {
        const gone = !link.title || link.status === 'done' || !link.scheduled_date || !link.scheduled_time;
        if (!gone) continue;
        await deleteTaskEvent(source, password, link);
        store.removeCalDavLink(link.task_id);
        removed += 1;
      }
      const links = new Map(store.calDavLinks(source.id).map((link) => [link.task_id, link]));
      const tasks = store
        .snapshot()
        .tasks.filter((task) => task.status === 'open' && task.scheduled_date && task.scheduled_time)
        .slice(0, 300);
      for (const task of tasks) {
        const saved = await putTaskEvent(source, password, task, links.get(task.id) || null);
        if (saved) {
          store.saveCalDavLink({ taskId: task.id, sourceId: source.id, href: saved.href, etag: saved.etag });
          pushed += 1;
        }
      }
    }
    return { imported, pushed, removed };
  }

  const fetchCalendar = async (url) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(normalizeCalendarUrl(url));
    } catch {
      throw new Error('Invalid calendar link');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Only http, https and webcal calendar links are supported');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        redirect: 'follow',
        headers: { Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' },
      });
      if (!response.ok) throw new Error(`Calendar server answered ${response.status}`);
      const text = await response.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_CALENDAR_BYTES) throw new Error('Calendar file is too large');
      return text;
    } finally {
      clearTimeout(timer);
    }
  };

  ipcMain.handle('state:get', (_event, weekStart) => {
    if (weekStart) lastWeek = weekStart;
    return store.snapshot(lastWeek);
  });

  ipcMain.handle('quest:create', (_event, input) => {
    store.createQuest(input || {});
    return reply();
  });

  ipcMain.handle('quest:update', (_event, id, patch) => {
    store.updateQuest(id, patch || {});
    return reply();
  });

  ipcMain.handle('quest:delete', (_event, id) => {
    store.deleteQuest(id);
    return reply();
  });

  ipcMain.handle('milestone:create', (_event, input) => {
    store.createMilestone(input || {});
    return reply();
  });

  ipcMain.handle('milestone:update', (_event, id, patch) => {
    store.updateMilestone(id, patch || {});
    return reply();
  });

  ipcMain.handle('milestone:delete', (_event, id) => {
    store.deleteMilestone(id);
    return reply();
  });

  ipcMain.handle('task:create', (_event, input) => {
    store.createTask(input || {});
    return reply();
  });

  ipcMain.handle('task:update', (_event, id, patch) => {
    store.updateTask(id, patch || {});
    return reply();
  });

  ipcMain.handle('task:delete', (_event, id) => {
    store.deleteTask(id);
    return reply();
  });

  ipcMain.handle('task:reorder', (_event, day, orderedIds) => {
    store.reorderTasks(day, Array.isArray(orderedIds) ? orderedIds : []);
    return reply();
  });

  ipcMain.handle('calendar:importFile', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Import calendar',
      properties: ['openFile'],
      filters: [{ name: 'iCalendar', extensions: ['ics', 'ical', 'ifb', 'txt'] }],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true, snapshot: reply() };
    const filePath = result.filePaths[0];
    const text = readCalendarFile(filePath);
    const parsed = parseIcs(text);
    const fallback = path.basename(filePath, path.extname(filePath));
    const sourceId = store.addCalendarSource({
      name: parsed.calendarName || fallback,
      kind: 'file',
      url: filePath,
      color: nextColor(),
    });
    const imported = store.replaceCalendarEvents(sourceId, parsed.events);
    return { canceled: false, imported, sourceId, snapshot: reply() };
  });

  ipcMain.handle('calendar:addUrl', async (_event, input) => {
    const url = normalizeCalendarUrl(input?.url);
    if (!url) throw new Error('Calendar link is required');
    const text = await fetchCalendar(url);
    const parsed = parseIcs(text);
    const host = (() => {
      try {
        return new URL(url).hostname.replace(/^www\./, '');
      } catch {
        return 'Calendar';
      }
    })();
    const sourceId = store.addCalendarSource({
      name: String(input?.name || '').trim() || parsed.calendarName || host,
      kind: 'url',
      url,
      color: nextColor(),
    });
    const imported = store.replaceCalendarEvents(sourceId, parsed.events);
    return { imported, sourceId, snapshot: reply() };
  });

  ipcMain.handle('calendar:sync', async () => {
    const sources = store.snapshot().calendarSources;
    const errors = [];
    let synced = 0;
    let imported = 0;
    let pushed = 0;
    let removed = 0;
    for (const summary of sources) {
      const source = store.getCalendarSource(summary.id);
      if (!source) continue;
      try {
        if (source.kind === 'caldav') {
          const result = await syncCalDav(source);
          imported += result.imported;
          pushed += result.pushed;
          removed += result.removed;
        } else {
          let text;
          if (source.kind === 'file') {
            if (!source.url) throw new Error('Calendar file is missing');
            text = readCalendarFile(source.url);
          } else {
            text = await fetchCalendar(source.url);
          }
          const parsed = parseIcs(text);
          imported += store.replaceCalendarEvents(source.id, parsed.events);
        }
        synced += 1;
      } catch (error) {
        errors.push({ id: source.id, name: source.name, error: error.message || String(error) });
      }
    }
    return { snapshot: reply(), synced, imported, pushed, removed, errors };
  });

  ipcMain.handle('calendar:addCaldav', async (_event, input) => {
    const url = String(input?.url || '').trim();
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error('Invalid CalDAV link');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Only http and https CalDAV links are supported');
    }
    if (parsedUrl.username || parsedUrl.password) {
      throw new Error('Put CalDAV credentials in the username and password fields, not in the URL');
    }
    const username = String(input?.username || '').trim();
    const password = String(input?.password || '');
    if (!username || !password) throw new Error('CalDAV username and password are required');
    const draft = { url: parsedUrl.toString(), username };
    const events = await pullCalDav(draft, password);
    const sourceId = store.addCalendarSource({
      name: String(input?.name || '').trim() || parsedUrl.hostname,
      kind: 'caldav',
      url: parsedUrl.toString(),
      color: nextColor(),
      username,
      secret: await protectSecret(password),
      pushTasks: Boolean(input?.pushTasks),
    });
    let imported = 0;
    try {
      imported = store.replaceCalendarEvents(sourceId, events);
    } catch (error) {
      store.removeCalendarSource(sourceId);
      throw error;
    }
    return { imported, sourceId, snapshot: reply() };
  });

  ipcMain.handle('calendar:setSourceHidden', (_event, id, hidden) => {
    store.setCalendarSourceHidden(id, Boolean(hidden));
    return reply();
  });

  ipcMain.handle('calendar:setPushTasks', (_event, id, enabled) => {
    const source = store.getCalendarSource(id);
    if (!source) throw new Error('Calendar not found');
    if (source.kind !== 'caldav') throw new Error('Only CalDAV calendars support two-way sync');
    store.updateCalendarSource(id, { pushTasks: Boolean(enabled) });
    return reply();
  });

  ipcMain.handle('entry:create', (_event, input) => {
    store.addManualEntry(input || {});
    return reply();
  });

  ipcMain.handle('entry:update', (_event, id, input) => {
    store.updateManualEntry(id, input || {});
    return reply();
  });

  ipcMain.handle('entry:delete', (_event, id) => {
    store.deleteManualEntry(id);
    return reply();
  });

  ipcMain.handle('calendar:remove', (_event, id) => {
    store.removeCalendarSource(id);
    return reply();
  });

  ipcMain.handle('calendar:setEventHidden', (_event, id, hidden) => {
    store.setEventHidden(id, Boolean(hidden));
    return reply();
  });

  ipcMain.handle('calendar:showAllEvents', () => {
    store.showAllEvents();
    return reply();
  });

  ipcMain.handle('calendar:copyEvent', (_event, id, target) => {
    store.copyEvent(id, target || {});
    return reply();
  });

  ipcMain.handle('calendar:moveEvent', (_event, id, target) => {
    store.moveLocalEvent(id, target || {});
    return reply();
  });

  ipcMain.handle('calendar:deleteLocalEvent', (_event, id) => {
    store.deleteLocalEvent(id);
    return reply();
  });

  ipcMain.handle('calendar:eventToTask', (_event, id, options) => {
    store.convertEventToTask(id, options || {});
    return reply();
  });

  ipcMain.handle('timer:start', (_event, input) => {
    store.startTimer(input || {});
    return reply();
  });

  ipcMain.handle('timer:stop', (_event, options) => {
    store.stopTimer(options || {});
    return reply();
  });

  ipcMain.handle('review:save', (_event, input) => {
    store.saveReview(input || {});
    return reply();
  });

  ipcMain.handle('review:week', (_event, weekStart) => store.weekStats(weekStart));

  ipcMain.handle('settings:set', (_event, patch) => {
    store.setSettings(patch || {});
    return reply();
  });

  ipcMain.handle('data:export', async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const result = await dialog.showSaveDialog({
      title: 'Export Horvian data',
      defaultPath: path.join(app.getPath('documents'), `horvian-export-${stamp}.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    fs.writeFileSync(result.filePath, JSON.stringify(store.exportData(), null, 2), 'utf8');
    return { canceled: false, path: result.filePath };
  });

  ipcMain.handle('data:import', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Import Horvian backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true, snapshot: reply() };
    const raw = fs.readFileSync(result.filePaths[0], 'utf8');
    if (Buffer.byteLength(raw, 'utf8') > 64 * 1024 * 1024) throw new Error('Backup file is too large');
    const payload = JSON.parse(raw);
    const counts = store.importData(payload);
    return { canceled: false, counts, snapshot: reply() };
  });

  ipcMain.handle('data:reset', () => {
    store.resetData();
    return reply();
  });

  ipcMain.handle('app:meta', () => ({
    version: app.getVersion(),
    dbPath: store.dbPath,
    platform: process.platform,
    electron: process.versions.electron,
  }));

  ipcMain.handle('app:openDataFolder', () => shell.openPath(path.dirname(store.dbPath)));
}

function unregisterIpc() {
  for (const channel of [
    'state:get',
    'quest:create',
    'quest:update',
    'quest:delete',
    'milestone:create',
    'milestone:update',
    'milestone:delete',
    'task:create',
    'task:update',
    'task:delete',
    'task:reorder',
    'calendar:importFile',
    'calendar:addUrl',
    'calendar:addCaldav',
    'calendar:sync',
    'calendar:setSourceHidden',
    'calendar:setPushTasks',
    'entry:create',
    'entry:update',
    'entry:delete',
    'calendar:remove',
    'calendar:setEventHidden',
    'calendar:showAllEvents',
    'calendar:copyEvent',
    'calendar:moveEvent',
    'calendar:deleteLocalEvent',
    'calendar:eventToTask',
    'timer:start',
    'timer:stop',
    'review:save',
    'review:week',
    'settings:set',
    'data:export',
    'data:import',
    'data:reset',
    'app:meta',
    'app:openDataFolder',
  ]) {
    ipcMain.removeHandler(channel);
  }
}

module.exports = { registerIpc, unregisterIpc, normalizeCalendarUrl, protectSecret, revealSecret };
