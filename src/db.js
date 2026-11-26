'use strict';

const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DAY_MS = 86400000;
const QUEST_COLORS = ['lime', 'amber', 'sky', 'violet', 'rose', 'mint'];

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'lime',
  target_hours REAL,
  status TEXT NOT NULL DEFAULT 'active',
  due_date TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  quest_id TEXT REFERENCES quests(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  scheduled_date TEXT,
  scheduled_time TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  recurrence TEXT NOT NULL DEFAULT 'none',
  blocked_by TEXT,
  estimate_minutes INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS milestones (
  id TEXT PRIMARY KEY,
  quest_id TEXT NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS time_entries (
  id TEXT PRIMARY KEY,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  quest_id TEXT REFERENCES quests(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'focus',
  planned_minutes INTEGER,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  completed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reviews (
  week_start TEXT PRIMARY KEY,
  wins TEXT NOT NULL DEFAULT '',
  challenges TEXT NOT NULL DEFAULT '',
  next_steps TEXT NOT NULL DEFAULT '',
  rating INTEGER,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'url',
  url TEXT,
  color TEXT NOT NULL DEFAULT 'sky',
  username TEXT,
  secret TEXT,
  push_tasks INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  last_synced TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  source_id TEXT REFERENCES calendar_sources(id) ON DELETE CASCADE,
  occurrence_key TEXT NOT NULL,
  uid TEXT,
  kind TEXT NOT NULL DEFAULT 'event',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  color TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  etag TEXT,
  remote_href TEXT,
  converted_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(source_id, occurrence_key)
);

CREATE TABLE IF NOT EXISTS caldav_links (
  task_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES calendar_sources(id) ON DELETE CASCADE,
  href TEXT NOT NULL,
  etag TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_start ON calendar_events(starts_at);
CREATE INDEX IF NOT EXISTS idx_milestones_quest ON milestones(quest_id);
CREATE INDEX IF NOT EXISTS idx_caldav_links_source ON caldav_links(source_id);
`;

const RECURRENCES = ['none', 'daily', 'weekly', 'monthly'];

const DEFAULT_SETTINGS = {
  language: 'en',
  theme: 'midnight',
  onboarded: false,
  dailyGoalHours: 4,
  hideExternalEvents: false,
};

const CALENDAR_COLORS = ['sky', 'violet', 'amber', 'rose', 'mint', 'lime'];

function pad(n) {
  return String(n).padStart(2, '0');
}

function localDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localTime(date = new Date()) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(dateStr, days) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

function startOfWeek(dateStr) {
  const d = parseDate(dateStr);
  const shift = (d.getDay() + 6) % 7; // Monday as first day
  d.setDate(d.getDate() - shift);
  return localDate(d);
}

function isValidDateString(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(parseDate(String(value)).getTime());
}

function isValidTimeString(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
}

function combineLocal(dateStr, timeStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
}

function nextRecurrenceDate(dateStr, recurrence) {
  if (recurrence === 'daily') return addDays(dateStr, 1);
  if (recurrence === 'weekly') return addDays(dateStr, 7);
  if (recurrence === 'monthly') {
    const [y, m, d] = dateStr.split('-').map(Number);
    const next = new Date(y, m, 1);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(d, lastDay));
    return localDate(next);
  }
  return dateStr;
}

function normalizeRecurrence(value) {
  return RECURRENCES.includes(value) ? value : 'none';
}

function dayBounds(dateStr) {
  const start = parseDate(dateStr);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return [start.getTime(), end.getTime()];
}

function overlapSeconds(entry, startMs, endMs, nowMs) {
  const s = Date.parse(entry.started_at);
  if (Number.isNaN(s)) return 0;
  const e = entry.ended_at ? Date.parse(entry.ended_at) : nowMs;
  if (Number.isNaN(e)) return 0;
  return Math.max(0, Math.min(e, endMs) - Math.max(s, startMs)) / 1000;
}

function isoNow() {
  return new Date().toISOString();
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function createStore(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA);

  const ensureColumn = (table, column, definition) => {
    const columns = db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all();
    if (!columns.some((item) => item.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };
  ensureColumn('tasks', 'scheduled_time', 'TEXT');
  ensureColumn('tasks', 'priority', "TEXT NOT NULL DEFAULT 'normal'");
  ensureColumn('tasks', 'recurrence', "TEXT NOT NULL DEFAULT 'none'");
  ensureColumn('tasks', 'blocked_by', 'TEXT');
  ensureColumn('calendar_events', 'hidden', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('calendar_events', 'etag', 'TEXT');
  ensureColumn('calendar_events', 'remote_href', 'TEXT');
  ensureColumn('calendar_events', 'color', 'TEXT');
  ensureColumn('calendar_sources', 'username', 'TEXT');
  ensureColumn('calendar_sources', 'secret', 'TEXT');
  ensureColumn('calendar_sources', 'push_tasks', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('calendar_sources', 'hidden', 'INTEGER NOT NULL DEFAULT 0');

  const getSetting = (key) => {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    if (!row) return DEFAULT_SETTINGS[key];
    try {
      return JSON.parse(row.value);
    } catch {
      return DEFAULT_SETTINGS[key];
    }
  };

  const setSetting = (key, value) => {
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, JSON.stringify(value));
  };

  const settings = () => {
    const out = { ...DEFAULT_SETTINGS };
    for (const row of db.prepare('SELECT key, value FROM settings').all()) {
      try {
        out[row.key] = JSON.parse(row.value);
      } catch {
        /* ignore broken values */
      }
    }
    return out;
  };

  const seed = (lang) => {
    if (db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get()) return;
    const de = lang === 'de';
    const now = isoNow();
    const today = localDate();
    const tomorrow = addDays(today, 1);

    const q1 = crypto.randomUUID();
    const q2 = crypto.randomUUID();
    const insertQuest = db.prepare(
      'INSERT INTO quests (id, title, description, color, target_hours, status, due_date, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertQuest.run(
      q1,
      de ? 'Portfolio neu aufsetzen' : 'Relaunch the portfolio',
      de
        ? 'Eine klare Seite, die zeigt, woran ich arbeite — und warum es zählt.'
        : 'One clear page that shows what I work on, and why it matters.',
      'lime',
      12,
      'active',
      null,
      0,
      now
    );
    insertQuest.run(
      q2,
      de ? 'Halbmarathon' : 'Half marathon',
      de ? 'Langsam aufbauen, dreimal pro Woche laufen.' : 'Build up slowly, run three times a week.',
      'sky',
      8,
      'active',
      null,
      1,
      now
    );

    const insertTask = db.prepare(
      'INSERT INTO tasks (id, quest_id, title, notes, status, scheduled_date, estimate_minutes, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertTask.run(crypto.randomUUID(), q1, de ? 'Struktur der Fallstudie skizzieren' : 'Outline the case study', '', 'open', today, 45, 0, now);
    insertTask.run(crypto.randomUUID(), q1, de ? 'Drei Referenzseiten sammeln' : 'Collect three reference sites', '', 'open', today, 20, 1, now);
    insertTask.run(crypto.randomUUID(), q1, de ? 'Ersten Entwurf schreiben' : 'Write the first draft', '', 'open', tomorrow, 60, 0, now);
    insertTask.run(crypto.randomUUID(), q2, de ? 'Lockerer 5-km-Lauf' : 'Easy 5k run', '', 'open', today, 30, 2, now);
    insertTask.run(crypto.randomUUID(), q2, de ? 'Startplatz buchen' : 'Book a race entry', '', 'open', tomorrow, 10, 1, now);

    const insertMilestone = db.prepare(
      'INSERT INTO milestones (id, quest_id, title, due_date, status, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertMilestone.run(crypto.randomUUID(), q1, de ? 'Fallstudie veröffentlicht' : 'Case study published', addDays(today, 14), 'open', 0, now);
    insertMilestone.run(crypto.randomUUID(), q1, de ? 'Startseite live' : 'Homepage live', addDays(today, 30), 'open', 1, now);

    db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', '1')").run();
  };

  const questRows = () => db.prepare('SELECT * FROM quests').all();
  const taskRows = () => db.prepare('SELECT * FROM tasks').all();
  const entryRows = () => db.prepare('SELECT * FROM time_entries').all();
  const reviewRows = () => db.prepare('SELECT * FROM reviews').all();

  const runningEntry = () =>
    db.prepare('SELECT * FROM time_entries WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1').get() || null;

  const snapshot = (weekStartArg) => {
    const today = localDate();
    const weekStart = startOfWeek(weekStartArg || today);
    const weekEnd = addDays(weekStart, 7);
    const [todayStart, todayEnd] = dayBounds(today);
    const [weekStartMs] = dayBounds(weekStart);
    const weekEndMs = parseDate(weekEnd).getTime();
    const nowMs = Date.now();

    const quests = questRows();
    const tasks = taskRows();
    const entries = entryRows();
    const reviews = reviewRows();

    const questById = new Map(quests.map((q) => [q.id, q]));
    const taskById = new Map(tasks.map((t) => [t.id, t]));

    const hoursByQuest = new Map();
    const secondsByTask = new Map();
    const addHours = (map, key, seconds) => {
      if (!key) return;
      map.set(key, (map.get(key) || 0) + seconds);
    };

    for (const entry of entries) {
      const questId = entry.quest_id || (entry.task_id ? taskById.get(entry.task_id)?.quest_id : null);
      addHours(secondsByTask, entry.task_id, overlapSeconds(entry, 0, nowMs + DAY_MS, nowMs));
      let bucket = hoursByQuest.get(questId);
      if (!bucket) {
        bucket = { total: 0, week: 0, today: 0 };
        hoursByQuest.set(questId, bucket);
      }
      bucket.total += overlapSeconds(entry, 0, nowMs + DAY_MS, nowMs);
      bucket.week += overlapSeconds(entry, weekStartMs, weekEndMs, nowMs);
      bucket.today += overlapSeconds(entry, todayStart, todayEnd, nowMs);
    }

    const milestoneRows = db.prepare('SELECT * FROM milestones ORDER BY sort_order, created_at').all();
    const sourceRows = db
      .prepare(
        'SELECT id, name, kind, url, color, username, push_tasks, hidden, last_synced, created_at FROM calendar_sources ORDER BY created_at'
      )
      .all();
    const eventRows = db
      .prepare(
        `SELECT e.*, s.name AS sourceName, COALESCE(s.color, e.color, 'violet') AS sourceColor,
                t.title AS convertedTaskTitle
         FROM calendar_events e
         LEFT JOIN calendar_sources s ON s.id = e.source_id
         LEFT JOIN tasks t ON t.id = e.converted_task_id
         ORDER BY e.starts_at`
      )
      .all();
    const milestoneCounts = new Map();
    for (const milestone of milestoneRows) {
      const bucket = milestoneCounts.get(milestone.quest_id) || { total: 0, done: 0 };
      bucket.total += 1;
      if (milestone.status === 'done') bucket.done += 1;
      milestoneCounts.set(milestone.quest_id, bucket);
    }

    const questsOut = quests
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at))
      .map((q) => {
        const bucket = hoursByQuest.get(q.id) || { total: 0, week: 0, today: 0 };
        const qTasks = tasks.filter((t) => t.quest_id === q.id);
        return {
          ...q,
          hoursTotal: round1(bucket.total / 3600),
          hoursWeek: round1(bucket.week / 3600),
          hoursToday: round1(bucket.today / 3600),
          openTasks: qTasks.filter((t) => t.status === 'open').length,
          doneTasks: qTasks.filter((t) => t.status === 'done').length,
          milestonesTotal: milestoneCounts.get(q.id)?.total || 0,
          milestonesDone: milestoneCounts.get(q.id)?.done || 0,
        };
      });

    const tasksOut = tasks
      .slice()
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
        const dayA = a.scheduled_date || '9999-99-99';
        const dayB = b.scheduled_date || '9999-99-99';
        if (dayA !== dayB) return dayA.localeCompare(dayB);
        return a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
      })
      .map((t) => {
        const quest = t.quest_id ? questById.get(t.quest_id) : null;
        const blocker = t.blocked_by ? taskById.get(t.blocked_by) : null;
        return {
          ...t,
          questTitle: quest ? quest.title : null,
          questColor: quest ? quest.color : null,
          trackedSeconds: Math.round(secondsByTask.get(t.id) || 0),
          blocked: Boolean(blocker && blocker.status !== 'done'),
          blockedByTitle: blocker ? blocker.title : null,
        };
      });

    // Focus heatmap: how much focused time lands in each hour of the day,
    // measured over the last eight weeks so the pattern is stable.
    const heatStart = nowMs - 56 * DAY_MS;
    const focusByHour = Array.from({ length: 24 }, () => 0);
    for (const entry of entries) {
      const entryStart = Math.max(Date.parse(entry.started_at), heatStart);
      const parsedEnd = entry.ended_at ? Date.parse(entry.ended_at) : nowMs;
      const entryEnd = Math.min(Number.isNaN(parsedEnd) ? nowMs : parsedEnd, nowMs);
      if (!(entryEnd > entryStart)) continue;
      let cursor = entryStart;
      let guard = 0;
      while (cursor < entryEnd && guard < 5000) {
        const at = new Date(cursor);
        const nextHour = new Date(at);
        nextHour.setMinutes(0, 0, 0);
        nextHour.setHours(at.getHours() + 1);
        const sliceEnd = Math.min(entryEnd, nextHour.getTime());
        focusByHour[at.getHours()] += Math.max(0, sliceEnd - cursor) / 1000;
        cursor = sliceEnd;
        guard += 1;
      }
    }

    const last7 = [];
    let streak = 0;
    for (let i = 6; i >= 0; i -= 1) {
      const day = addDays(today, -i);
      const [s, e] = dayBounds(day);
      let seconds = 0;
      for (const entry of entries) seconds += overlapSeconds(entry, s, e, nowMs);
      last7.push({ date: day, seconds: Math.round(seconds) });
    }
    for (let i = 0; i < 400; i += 1) {
      const day = addDays(today, -i);
      const [s, e] = dayBounds(day);
      let seconds = 0;
      for (const entry of entries) seconds += overlapSeconds(entry, s, e, nowMs);
      if (seconds >= 60) {
        streak += 1;
      } else if (i === 0) {
        continue; // a day without work does not break the streak until it is over
      } else {
        break;
      }
    }

    let weekSeconds = 0;
    for (const entry of entries) weekSeconds += overlapSeconds(entry, weekStartMs, weekEndMs, nowMs);
    let todaySeconds = 0;
    for (const entry of entries) todaySeconds += overlapSeconds(entry, todayStart, todayEnd, nowMs);

    const doneToday = tasks.filter((t) => t.status === 'done' && t.completed_at && localDate(new Date(t.completed_at)) === today).length;
    const doneWeek = tasks.filter(
      (t) => t.status === 'done' && t.completed_at && t.completed_at >= parseDate(weekStart).toISOString()
    ).length;

    const hoursByDay = {};
    for (const entry of entries) {
      const entryStart = Date.parse(entry.started_at);
      if (Number.isNaN(entryStart)) continue;
      const entryEnd = entry.ended_at ? Date.parse(entry.ended_at) : nowMs;
      if (!(entryEnd > entryStart)) continue;
      const cursor = new Date(entryStart);
      cursor.setHours(0, 0, 0, 0);
      let guard = 0;
      while (cursor.getTime() < entryEnd && guard < 400) {
        const key = localDate(cursor);
        const [dayStart, dayEnd] = dayBounds(key);
        const overlap = Math.max(0, Math.min(entryEnd, dayEnd) - Math.max(entryStart, dayStart)) / 1000;
        if (overlap > 0) hoursByDay[key] = (hoursByDay[key] || 0) + overlap;
        cursor.setDate(cursor.getDate() + 1);
        guard += 1;
      }
    }

    const running = runningEntry();
    const runningTask = running && running.task_id ? taskById.get(running.task_id) : null;
    const runningQuest = running ? questById.get(running.quest_id || runningTask?.quest_id) : null;

    return {
      today,
      weekStart,
      weekEnd,
      quests: questsOut,
      tasks: tasksOut,
      entries: db
        .prepare(
          `SELECT e.*, t.title AS taskTitle, q.title AS questTitle, q.color AS questColor
           FROM time_entries e
           LEFT JOIN tasks t ON t.id = e.task_id
           LEFT JOIN quests q ON q.id = COALESCE(e.quest_id, t.quest_id)
           ORDER BY e.started_at DESC LIMIT 60`
        )
        .all(),
      running: running
        ? {
            ...running,
            taskTitle: runningTask ? runningTask.title : null,
            questTitle: runningQuest ? runningQuest.title : null,
            questColor: runningQuest ? runningQuest.color : null,
          }
        : null,
      reviews,
      milestones: milestoneRows.map((milestone) => {
        const quest = questById.get(milestone.quest_id);
        return {
          ...milestone,
          questTitle: quest ? quest.title : null,
          questColor: quest ? quest.color : null,
        };
      }),
      calendarSources: sourceRows.map((source) => ({
        ...source,
        eventCount: eventRows.filter((event) => event.source_id === source.id && !event.hidden).length,
      })),
      calendarEvents: eventRows,
      stats: {
        todaySeconds: Math.round(todaySeconds),
        weekSeconds: Math.round(weekSeconds),
        last7,
        streak,
        doneToday,
        doneWeek,
        totalQuests: quests.length,
        focusByHour: focusByHour.map((seconds) => Math.round(seconds)),
      },
      dayHours: hoursByDay,
      settings: settings(),
      questColors: QUEST_COLORS,
    };
  };

  const createQuest = ({ title, description = '', targetHours = null, color = 'lime', dueDate = null }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('Quest title is required');
    const id = crypto.randomUUID();
    const order = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM quests').get().n;
    db.prepare(
      'INSERT INTO quests (id, title, description, color, target_hours, status, due_date, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, clean, String(description || ''), color, targetHours, 'active', dueDate, order, isoNow());
    return id;
  };

  const QUEST_FIELDS = {
    title: 'title',
    description: 'description',
    color: 'color',
    target_hours: 'target_hours',
    targetHours: 'target_hours',
    status: 'status',
    due_date: 'due_date',
    dueDate: 'due_date',
  };

  const updateQuest = (id, patch = {}) => {
    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(QUEST_FIELDS)) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) {
        sets.push(`${column} = ?`);
        values.push(patch[key]);
      }
    }
    if (!sets.length) return;
    values.push(id);
    db.prepare(`UPDATE quests SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  };

  const deleteQuest = (id) => {
    db.exec('BEGIN');
    try {
      db.prepare(
        'UPDATE tasks SET blocked_by = NULL WHERE blocked_by IN (SELECT id FROM tasks WHERE quest_id = ?)'
      ).run(id);
      db.prepare('DELETE FROM time_entries WHERE quest_id = ? OR task_id IN (SELECT id FROM tasks WHERE quest_id = ?)').run(id, id);
      db.prepare('DELETE FROM tasks WHERE quest_id = ?').run(id);
      db.prepare('DELETE FROM quests WHERE id = ?').run(id);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const createTask = ({
    title,
    questId = null,
    scheduledDate = null,
    scheduledTime = null,
    estimateMinutes = null,
    notes = '',
    priority = 'normal',
    recurrence = 'none',
    blockedBy = null,
  }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('Task title is required');
    const id = crypto.randomUUID();
    const order = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM tasks WHERE scheduled_date IS ?')
      .get(scheduledDate || null).n;
    const blocker = blockedBy && blockedBy !== id ? db.prepare('SELECT id FROM tasks WHERE id = ?').get(blockedBy) : null;
    db.prepare(
      'INSERT INTO tasks (id, quest_id, title, notes, status, scheduled_date, scheduled_time, priority, recurrence, blocked_by, estimate_minutes, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      questId || null,
      clean,
      String(notes || ''),
      'open',
      scheduledDate || null,
      scheduledTime || null,
      priority === 'high' || priority === 'low' ? priority : 'normal',
      normalizeRecurrence(recurrence),
      blocker ? blocker.id : null,
      estimateMinutes || null,
      order,
      isoNow()
    );
    return id;
  };

  const TASK_FIELDS = {
    title: 'title',
    notes: 'notes',
    quest_id: 'quest_id',
    questId: 'quest_id',
    status: 'status',
    scheduled_date: 'scheduled_date',
    scheduledDate: 'scheduled_date',
    scheduled_time: 'scheduled_time',
    scheduledTime: 'scheduled_time',
    priority: 'priority',
    recurrence: 'recurrence',
    blocked_by: 'blocked_by',
    blockedBy: 'blocked_by',
    estimate_minutes: 'estimate_minutes',
    estimateMinutes: 'estimate_minutes',
    sort_order: 'sort_order',
    sortOrder: 'sort_order',
  };

  const dependencyLoops = (taskId, blockerId) => {
    let cursor = blockerId;
    for (let guard = 0; cursor && guard < 200; guard += 1) {
      if (cursor === taskId) return true;
      cursor = db.prepare('SELECT blocked_by FROM tasks WHERE id = ?').get(cursor)?.blocked_by || null;
    }
    return false;
  };

  const spawnRecurringTask = (task) => {
    if (!task || normalizeRecurrence(task.recurrence) === 'none') return null;
    const base = task.scheduled_date || localDate();
    const next = nextRecurrenceDate(base, task.recurrence);
    const id = crypto.randomUUID();
    const order = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM tasks WHERE scheduled_date IS ?')
      .get(next).n;
    db.prepare(
      'INSERT INTO tasks (id, quest_id, title, notes, status, scheduled_date, scheduled_time, priority, recurrence, blocked_by, estimate_minutes, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)'
    ).run(
      id,
      task.quest_id || null,
      task.title,
      task.notes || '',
      'open',
      next,
      task.scheduled_time || null,
      task.priority || 'normal',
      normalizeRecurrence(task.recurrence),
      task.estimate_minutes || null,
      order,
      isoNow()
    );
    return id;
  };

  const updateTask = (id, patch = {}) => {
    const before = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!before) return null;

    const requestedBlocker = Object.prototype.hasOwnProperty.call(patch, 'blockedBy')
      ? patch.blockedBy
      : Object.prototype.hasOwnProperty.call(patch, 'blocked_by')
        ? patch.blocked_by
        : undefined;
    if (requestedBlocker !== undefined) {
      const blockerId = requestedBlocker || null;
      if (blockerId === id) throw new Error('A task cannot block itself');
      if (blockerId && dependencyLoops(id, blockerId)) throw new Error('Task dependencies cannot form a loop');
    }

    if (patch.status === 'done' && before.status !== 'done' && before.blocked_by) {
      const blocker = db.prepare('SELECT status FROM tasks WHERE id = ?').get(before.blocked_by);
      if (blocker && blocker.status !== 'done') throw new Error('Finish the blocking task first');
    }

    const sets = [];
    const values = [];
    for (const [key, column] of Object.entries(TASK_FIELDS)) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) {
        sets.push(`${column} = ?`);
        values.push(column === 'recurrence' ? normalizeRecurrence(patch[key]) : patch[key]);
      }
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'status')) {
      sets.push('completed_at = ?');
      values.push(patch.status === 'done' ? isoNow() : null);
    }
    if (!sets.length) return null;
    values.push(id);
    db.prepare(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`).run(...values);

    if (patch.status === 'done' && before.status !== 'done') {
      return spawnRecurringTask({ ...before, recurrence: patch.recurrence || before.recurrence });
    }
    return null;
  };

  const deleteTask = (id) => {
    db.prepare('UPDATE tasks SET blocked_by = NULL WHERE blocked_by = ?').run(id);
    // Keep any CalDAV link so the next sync can delete the remote event too.
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  };

  const reorderTasks = (day, orderedIds) => {
    const stmt = db.prepare('UPDATE tasks SET scheduled_date = ?, sort_order = ? WHERE id = ?');
    db.exec('BEGIN');
    try {
      orderedIds.forEach((id, index) => stmt.run(day, index, id));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const createMilestone = ({ questId, title, dueDate = null }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('Milestone title is required');
    if (!questId) throw new Error('Milestone needs a quest');
    const id = crypto.randomUUID();
    const order = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM milestones WHERE quest_id = ?').get(questId).n;
    db.prepare(
      'INSERT INTO milestones (id, quest_id, title, due_date, status, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, questId, clean, dueDate || null, 'open', order, isoNow());
    return id;
  };

  const updateMilestone = (id, patch = {}) => {
    const sets = [];
    const values = [];
    const fields = { title: 'title', dueDate: 'due_date', due_date: 'due_date', status: 'status' };
    for (const [key, column] of Object.entries(fields)) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) {
        sets.push(`${column} = ?`);
        values.push(patch[key] === '' ? null : patch[key]);
      }
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'status')) {
      sets.push('completed_at = ?');
      values.push(patch.status === 'done' ? isoNow() : null);
    }
    if (!sets.length) return;
    values.push(id);
    db.prepare(`UPDATE milestones SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  };

  const deleteMilestone = (id) => {
    db.prepare('DELETE FROM milestones WHERE id = ?').run(id);
  };

  const addCalendarSource = ({
    name,
    kind = 'url',
    url = null,
    color = 'sky',
    username = null,
    secret = null,
    pushTasks = false,
  }) => {
    const cleanKind = kind === 'file' ? 'file' : kind === 'caldav' ? 'caldav' : 'url';
    const clean = String(name || '').trim() || (cleanKind === 'file' ? 'Calendar file' : 'Calendar');
    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO calendar_sources (id, name, kind, url, color, username, secret, push_tasks, hidden, last_synced, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)'
    ).run(
      id,
      clean,
      cleanKind,
      url || null,
      CALENDAR_COLORS.includes(color) ? color : 'sky',
      username || null,
      secret || null,
      pushTasks ? 1 : 0,
      isoNow()
    );
    return id;
  };

  const getCalendarSource = (id) => db.prepare('SELECT * FROM calendar_sources WHERE id = ?').get(id) || null;

  const updateCalendarSource = (id, patch = {}) => {
    const sets = [];
    const values = [];
    if (Object.prototype.hasOwnProperty.call(patch, 'name')) {
      sets.push('name = ?');
      values.push(String(patch.name || '').trim() || 'Calendar');
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'color') && CALENDAR_COLORS.includes(patch.color)) {
      sets.push('color = ?');
      values.push(patch.color);
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'username')) {
      sets.push('username = ?');
      values.push(patch.username || null);
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'pushTasks')) {
      sets.push('push_tasks = ?');
      values.push(patch.pushTasks ? 1 : 0);
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'hidden')) {
      sets.push('hidden = ?');
      values.push(patch.hidden ? 1 : 0);
    }
    if (!sets.length) return;
    values.push(id);
    db.prepare(`UPDATE calendar_sources SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  };

  const setCalendarSourceHidden = (id, hidden) => {
    const changes = db
      .prepare('UPDATE calendar_sources SET hidden = ? WHERE id = ?')
      .run(hidden ? 1 : 0, id).changes;
    if (!changes) throw new Error('Calendar not found');
  };

  const removeCalendarSource = (id) => {
    db.prepare('DELETE FROM caldav_links WHERE source_id = ?').run(id);
    db.prepare('DELETE FROM calendar_events WHERE source_id = ?').run(id);
    db.prepare('DELETE FROM calendar_sources WHERE id = ?').run(id);
  };

  const replaceCalendarEvents = (sourceId, items = []) => {
    const now = isoNow();
    const upsert = db.prepare(
      `INSERT INTO calendar_events (id, source_id, occurrence_key, uid, kind, title, description, location, starts_at, ends_at, all_day, etag, remote_href, converted_task_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
       ON CONFLICT(source_id, occurrence_key) DO UPDATE SET
         uid = excluded.uid, kind = excluded.kind, title = excluded.title, description = excluded.description,
         location = excluded.location, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
         all_day = excluded.all_day, etag = COALESCE(excluded.etag, calendar_events.etag),
         remote_href = COALESCE(excluded.remote_href, calendar_events.remote_href),
         updated_at = excluded.updated_at`
    );
    const keep = new Set();
    db.exec('BEGIN');
    try {
      for (const item of items) {
        const key = item.occurrenceKey || `${item.uid || item.title}@${item.startsAt}`;
        if (!key || !item.startsAt) continue;
        keep.add(key);
        upsert.run(
          crypto.randomUUID(),
          sourceId,
          key,
          item.uid || null,
          item.kind === 'task' ? 'task' : 'event',
          String(item.title || 'Untitled'),
          String(item.description || ''),
          String(item.location || ''),
          item.startsAt,
          item.endsAt || null,
          item.allDay ? 1 : 0,
          item.etag || null,
          item.remoteHref || null,
          now,
          now
        );
      }
      const stale = db
        .prepare('SELECT id, occurrence_key, converted_task_id FROM calendar_events WHERE source_id = ?')
        .all(sourceId);
      const drop = db.prepare('DELETE FROM calendar_events WHERE id = ?');
      for (const row of stale) {
        if (!keep.has(row.occurrence_key) && !row.converted_task_id) drop.run(row.id);
      }
      db.prepare('UPDATE calendar_sources SET last_synced = ? WHERE id = ?').run(now, sourceId);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return keep.size;
  };

  const setEventHidden = (id, hidden) => {
    const changes = db
      .prepare('UPDATE calendar_events SET hidden = ?, updated_at = ? WHERE id = ?')
      .run(hidden ? 1 : 0, isoNow(), id).changes;
    if (!changes) throw new Error('Event not found');
  };

  const showAllEvents = () => {
    db.prepare('UPDATE calendar_events SET hidden = 0, updated_at = ? WHERE hidden = 1').run(isoNow());
  };

  // A drag-copy becomes a local event without a source. It keeps the original
  // title, notes, location and duration but can be moved or deleted on its own.
  const eventTarget = (event, target = {}) => {
    const date = target.date || localDate(new Date(event.starts_at));
    if (!isValidDateString(date)) throw new Error('Choose a valid date');
    const allDay = Object.prototype.hasOwnProperty.call(target, 'allDay')
      ? Boolean(target.allDay)
      : Boolean(event.all_day);
    if (allDay) {
      const start = combineLocal(date, '00:00');
      let days = 0;
      if (event.ends_at) {
        const duration = Date.parse(event.ends_at) - Date.parse(event.starts_at);
        if (Number.isFinite(duration) && duration > 0) days = Math.max(1, Math.ceil(duration / DAY_MS));
      }
      const end = new Date(start);
      if (days > 0) end.setDate(end.getDate() + days);
      return { allDay: true, startsAt: start.toISOString(), endsAt: days > 0 ? end.toISOString() : null };
    }
    const time = target.time || localTime(new Date(event.starts_at));
    if (!isValidTimeString(time)) throw new Error('Choose a valid start time');
    const start = combineLocal(date, time);
    let duration = event.ends_at ? Date.parse(event.ends_at) - Date.parse(event.starts_at) : 45 * 60000;
    if (!Number.isFinite(duration) || duration <= 0) duration = 45 * 60000;
    duration = Math.min(duration, DAY_MS);
    return { allDay: false, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + duration).toISOString() };
  };

  const copyEvent = (eventId, target = {}) => {
    const event = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(eventId);
    if (!event) throw new Error('Event not found');
    const when = eventTarget(event, target);
    const source = event.source_id
      ? db.prepare('SELECT color FROM calendar_sources WHERE id = ?').get(event.source_id)
      : null;
    const id = crypto.randomUUID();
    const now = isoNow();
    db.prepare(
      `INSERT INTO calendar_events
       (id, source_id, occurrence_key, uid, kind, title, description, location, starts_at, ends_at, all_day, color, hidden, etag, remote_href, converted_task_id, created_at, updated_at)
       VALUES (?, NULL, ?, NULL, 'event', ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, NULL, ?, ?)`
    ).run(
      id,
      `local:${id}`,
      event.title,
      event.description,
      event.location,
      when.startsAt,
      when.endsAt,
      when.allDay ? 1 : 0,
      event.color || source?.color || 'violet',
      now,
      now
    );
    return id;
  };

  const moveLocalEvent = (eventId, target = {}) => {
    const event = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(eventId);
    if (!event) throw new Error('Event not found');
    if (event.source_id) throw new Error('Only local event copies can be moved');
    const when = eventTarget(event, target);
    db.prepare(
      'UPDATE calendar_events SET starts_at = ?, ends_at = ?, all_day = ?, updated_at = ? WHERE id = ? AND source_id IS NULL'
    ).run(when.startsAt, when.endsAt, when.allDay ? 1 : 0, isoNow(), eventId);
  };

  const deleteLocalEvent = (eventId) => {
    const event = db.prepare('SELECT source_id FROM calendar_events WHERE id = ?').get(eventId);
    if (!event) throw new Error('Event not found');
    if (event.source_id) throw new Error('Only local event copies can be deleted');
    db.prepare('DELETE FROM calendar_events WHERE id = ? AND source_id IS NULL').run(eventId);
  };

  const convertEventToTask = (
    eventId,
    { questId = null, title = null, scheduledDate = null, scheduledTime = null, estimateMinutes = null, priority = 'normal' } = {}
  ) => {
    const event = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(eventId);
    if (!event) throw new Error('Event not found');
    if (event.converted_task_id) {
      const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(event.converted_task_id);
      if (existing) return existing.id;
    }
    const start = new Date(event.starts_at);
    let estimate = estimateMinutes;
    if (!estimate && !event.all_day && event.ends_at) {
      const minutes = Math.round((Date.parse(event.ends_at) - Date.parse(event.starts_at)) / 60000);
      if (minutes > 0 && minutes <= 24 * 60) estimate = minutes;
    }
    const notes = [];
    if (event.description) notes.push(event.description);
    if (event.location) notes.push(event.location);
    const source = db.prepare('SELECT name FROM calendar_sources WHERE id = ?').get(event.source_id);
    if (source) notes.push(`From calendar: ${source.name}`);
    const time =
      scheduledTime !== null && scheduledTime !== undefined && scheduledTime !== ''
        ? scheduledTime
        : event.all_day
          ? null
          : localTime(start);
    const taskId = createTask({
      title: String(title || event.title || 'Untitled task'),
      questId,
      scheduledDate: scheduledDate || localDate(start),
      scheduledTime: time,
      estimateMinutes: estimate,
      notes: notes.join('\n\n'),
      priority,
    });
    db.prepare('UPDATE calendar_events SET converted_task_id = ?, updated_at = ? WHERE id = ?').run(taskId, isoNow(), eventId);
    return taskId;
  };

  const calDavLinks = (sourceId) =>
    db
      .prepare(
        `SELECT l.task_id, l.href, l.etag, t.title, t.status, t.scheduled_date, t.scheduled_time, t.estimate_minutes, t.notes
         FROM caldav_links l
         LEFT JOIN tasks t ON t.id = l.task_id
         WHERE l.source_id = ?`
      )
      .all(sourceId);

  const saveCalDavLink = ({ taskId, sourceId, href, etag = null }) => {
    db.prepare(
      `INSERT INTO caldav_links (task_id, source_id, href, etag, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(task_id) DO UPDATE SET source_id = excluded.source_id, href = excluded.href,
         etag = excluded.etag, updated_at = excluded.updated_at`
    ).run(taskId, sourceId, href, etag, isoNow());
  };

  const removeCalDavLink = (taskId) => {
    db.prepare('DELETE FROM caldav_links WHERE task_id = ?').run(taskId);
  };

  const addManualEntry = ({ taskId = null, questId = null, date, startTime, minutes }) => {
    if (!isValidDateString(date)) throw new Error('Choose a valid date');
    if (!isValidTimeString(startTime)) throw new Error('Choose a valid start time');
    const duration = Math.round(Number(minutes));
    if (!Number.isFinite(duration) || duration < 1 || duration > 24 * 60) {
      throw new Error('Duration must be between 1 and 1440 minutes');
    }
    let task = null;
    if (taskId) {
      task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
      if (!task) throw new Error('Task not found');
    }
    const resolvedQuest = questId || task?.quest_id || null;
    if (!task && !resolvedQuest) throw new Error('Choose a task or a quest');
    const started = combineLocal(date, startTime);
    const ended = new Date(started.getTime() + duration * 60000);
    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO time_entries (id, task_id, quest_id, kind, planned_minutes, started_at, ended_at, completed) VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
    ).run(id, task?.id || null, resolvedQuest, 'manual', duration, started.toISOString(), ended.toISOString());
    return id;
  };

  const updateManualEntry = (id, { taskId = null, questId = null, date, startTime, minutes }) => {
    const entry = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id);
    if (!entry) throw new Error('Session not found');
    if (entry.kind !== 'manual') throw new Error('Only manually added sessions can be edited');
    if (!isValidDateString(date)) throw new Error('Choose a valid date');
    if (!isValidTimeString(startTime)) throw new Error('Choose a valid start time');
    const duration = Math.round(Number(minutes));
    if (!Number.isFinite(duration) || duration < 1 || duration > 24 * 60) {
      throw new Error('Duration must be between 1 and 1440 minutes');
    }
    let task = null;
    if (taskId) {
      task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
      if (!task) throw new Error('Task not found');
    }
    const resolvedQuest = questId || task?.quest_id || null;
    if (!task && !resolvedQuest) throw new Error('Choose a task or a quest');
    const started = combineLocal(date, startTime);
    const ended = new Date(started.getTime() + duration * 60000);
    db.prepare(
      'UPDATE time_entries SET task_id = ?, quest_id = ?, planned_minutes = ?, started_at = ?, ended_at = ? WHERE id = ?'
    ).run(task?.id || null, resolvedQuest, duration, started.toISOString(), ended.toISOString(), id);
  };

  const deleteManualEntry = (id) => {
    const entry = db.prepare('SELECT kind FROM time_entries WHERE id = ?').get(id);
    if (!entry) throw new Error('Session not found');
    if (entry.kind !== 'manual') throw new Error('Only manually added sessions can be deleted');
    db.prepare('DELETE FROM time_entries WHERE id = ?').run(id);
  };

  const startTimer = ({ taskId, plannedMinutes = null }) => {
    const existing = runningEntry();
    if (existing) stopTimer({});
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
    if (!task) throw new Error('Task not found');
    const id = crypto.randomUUID();
    db.prepare(
      'INSERT INTO time_entries (id, task_id, quest_id, kind, planned_minutes, started_at, ended_at, completed) VALUES (?, ?, ?, ?, ?, ?, NULL, 0)'
    ).run(id, task.id, task.quest_id || null, 'focus', plannedMinutes || null, isoNow());
    return id;
  };

  const stopTimer = ({ completeTask = false, discard = false } = {}) => {
    const running = runningEntry();
    if (!running) return null;
    if (discard) {
      db.prepare('DELETE FROM time_entries WHERE id = ?').run(running.id);
      return null;
    }
    const end = isoNow();
    db.prepare('UPDATE time_entries SET ended_at = ?, completed = ? WHERE id = ?').run(end, completeTask ? 1 : 0, running.id);
    if (completeTask && running.task_id) updateTask(running.task_id, { status: 'done' });
    return db.prepare('SELECT * FROM time_entries WHERE id = ?').get(running.id);
  };

  const saveReview = ({ weekStart: week, wins = '', challenges = '', nextSteps = '', rating = null }) => {
    const start = startOfWeek(week || localDate());
    db.prepare(
      `INSERT INTO reviews (week_start, wins, challenges, next_steps, rating, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(week_start) DO UPDATE SET wins = excluded.wins, challenges = excluded.challenges,
         next_steps = excluded.next_steps, rating = excluded.rating, updated_at = excluded.updated_at`
    ).run(start, String(wins), String(challenges), String(nextSteps), rating, isoNow());
    return start;
  };

  const setSettings = (patch = {}) => {
    for (const [key, value] of Object.entries(patch)) {
      if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) setSetting(key, value);
    }
  };

  const exportData = () => ({
    app: 'horvian',
    exportedAt: isoNow(),
    settings: settings(),
    quests: questRows(),
    milestones: db.prepare('SELECT * FROM milestones').all(),
    tasks: taskRows(),
    timeEntries: entryRows(),
    reviews: reviewRows(),
    calendarSources: db
      .prepare(
        'SELECT id, name, kind, url, color, username, push_tasks, hidden, last_synced, created_at FROM calendar_sources'
      )
      .all(),
    calendarEvents: db.prepare('SELECT * FROM calendar_events').all(),
  });

  const importData = (payload) => {
    if (!payload || typeof payload !== 'object') throw new Error('Invalid backup file');
    const insertRow = (table, columns, row) => {
      if (!row || typeof row !== 'object') return 0;
      const present = columns.filter((column) => Object.prototype.hasOwnProperty.call(row, column));
      if (!present.length) return 0;
      const sql = `INSERT OR IGNORE INTO ${table} (${present.join(', ')}) VALUES (${present.map(() => '?').join(', ')})`;
      return db.prepare(sql).run(...present.map((column) => row[column])).changes;
    };
    const counts = { quests: 0, milestones: 0, tasks: 0, timeEntries: 0, reviews: 0, calendarSources: 0, calendarEvents: 0 };
    db.exec('BEGIN');
    try {
      for (const quest of payload.quests || []) {
        counts.quests += insertRow(
          'quests',
          ['id', 'title', 'description', 'color', 'target_hours', 'status', 'due_date', 'sort_order', 'created_at'],
          quest
        );
      }
      for (const milestone of payload.milestones || []) {
        counts.milestones += insertRow(
          'milestones',
          ['id', 'quest_id', 'title', 'due_date', 'status', 'sort_order', 'created_at', 'completed_at'],
          milestone
        );
      }
      for (const task of payload.tasks || []) {
        counts.tasks += insertRow(
          'tasks',
          [
            'id',
            'quest_id',
            'title',
            'notes',
            'status',
            'scheduled_date',
            'scheduled_time',
            'priority',
            'recurrence',
            'blocked_by',
            'estimate_minutes',
            'sort_order',
            'created_at',
            'completed_at',
          ],
          task
        );
      }
      for (const entry of payload.timeEntries || []) {
        counts.timeEntries += insertRow(
          'time_entries',
          ['id', 'task_id', 'quest_id', 'kind', 'planned_minutes', 'started_at', 'ended_at', 'completed'],
          entry
        );
      }
      for (const review of payload.reviews || []) {
        counts.reviews += insertRow(
          'reviews',
          ['week_start', 'wins', 'challenges', 'next_steps', 'rating', 'updated_at'],
          review
        );
      }
      for (const source of payload.calendarSources || []) {
        counts.calendarSources += insertRow(
          'calendar_sources',
          ['id', 'name', 'kind', 'url', 'color', 'username', 'push_tasks', 'hidden', 'last_synced', 'created_at'],
          source
        );
      }
      for (const event of payload.calendarEvents || []) {
        counts.calendarEvents += insertRow(
          'calendar_events',
          [
            'id',
            'source_id',
            'occurrence_key',
            'uid',
            'kind',
            'title',
            'description',
            'location',
            'starts_at',
            'ends_at',
            'all_day',
            'color',
            'hidden',
            'converted_task_id',
            'created_at',
            'updated_at',
          ],
          event
        );
      }
      db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return counts;
  };

  const resetData = () => {
    db.exec('BEGIN');
    try {
      db.exec(
        'DELETE FROM caldav_links; DELETE FROM calendar_events; DELETE FROM calendar_sources; DELETE FROM milestones; DELETE FROM time_entries; DELETE FROM tasks; DELETE FROM quests; DELETE FROM reviews;'
      );
      db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', '1') ON CONFLICT(key) DO UPDATE SET value = '1'").run();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };

  const weekStats = (weekStartArg) => {
    const start = startOfWeek(weekStartArg || localDate());
    const end = addDays(start, 7);
    const [startMs] = dayBounds(start);
    const endMs = parseDate(end).getTime();
    const nowMs = Date.now();
    const entries = entryRows();
    const tasks = taskRows();
    const quests = questRows();
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const secondsByQuest = new Map();
    let totalSeconds = 0;
    let sessions = 0;

    for (const entry of entries) {
      const seconds = overlapSeconds(entry, startMs, endMs, nowMs);
      if (seconds <= 0) continue;
      const questId = entry.quest_id || (entry.task_id ? taskById.get(entry.task_id)?.quest_id : null);
      secondsByQuest.set(questId || 'none', (secondsByQuest.get(questId || 'none') || 0) + seconds);
      totalSeconds += seconds;
      if (entry.ended_at) sessions += 1;
    }

    const byQuest = quests
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((q) => ({ id: q.id, title: q.title, color: q.color, hours: round1((secondsByQuest.get(q.id) || 0) / 3600) }));
    if (secondsByQuest.has('none')) {
      byQuest.push({ id: 'none', title: 'No quest', color: 'muted', hours: round1(secondsByQuest.get('none') / 3600) });
    }

    const startIso = parseDate(start).toISOString();
    const endIso = parseDate(end).toISOString();
    const doneTasks = tasks.filter(
      (t) => t.status === 'done' && t.completed_at && t.completed_at >= startIso && t.completed_at < endIso
    ).length;

    const weekEntries = db
      .prepare(
        `SELECT e.*, t.title AS taskTitle, q.title AS questTitle, q.color AS questColor
         FROM time_entries e
         LEFT JOIN tasks t ON t.id = e.task_id
         LEFT JOIN quests q ON q.id = COALESCE(e.quest_id, t.quest_id)
         ORDER BY e.started_at DESC`
      )
      .all()
      .filter((entry) => {
        const started = Date.parse(entry.started_at);
        return started >= startMs && started < endMs;
      });

    return {
      weekStart: start,
      weekEnd: end,
      byQuest,
      totalHours: round1(totalSeconds / 3600),
      totalSeconds: Math.round(totalSeconds),
      sessions,
      doneTasks,
      entries: weekEntries,
    };
  };

  return {
    dbPath,
    seed,
    weekStats,
    snapshot,
    createQuest,
    updateQuest,
    deleteQuest,
    createTask,
    updateTask,
    deleteTask,
    reorderTasks,
    createMilestone,
    updateMilestone,
    deleteMilestone,
    addCalendarSource,
    getCalendarSource,
    updateCalendarSource,
    setCalendarSourceHidden,
    removeCalendarSource,
    replaceCalendarEvents,
    calDavLinks,
    saveCalDavLink,
    removeCalDavLink,
    addManualEntry,
    updateManualEntry,
    deleteManualEntry,
    setEventHidden,
    showAllEvents,
    copyEvent,
    moveLocalEvent,
    deleteLocalEvent,
    convertEventToTask,
    importData,
    startTimer,
    stopTimer,
    saveReview,
    setSettings,
    exportData,
    resetData,
    close: () => db.close(),
    _helpers: { localDate, addDays, startOfWeek, dayBounds, overlapSeconds },
  };
}

module.exports = {
  createStore,
  QUEST_COLORS,
  CALENDAR_COLORS,
  RECURRENCES,
  localDate,
  localTime,
  addDays,
  startOfWeek,
};
