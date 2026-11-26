'use strict';

/* Horvian — an independent, local-first quest & focus tracker.
   No network access, no account, no telemetry. */

const api = window.horvian;

const state = {
  data: null,
  meta: null,
  route: 'today',
  planWeek: null,
  calMonth: null,
  calMode: 'month',
  calWeek: null,
  calSelected: null,
  weekMeta: null,
  reviewSessionId: null,
  focusTaskId: null,
  focusDuration: 25,
  reviewWeek: null,
  weekStats: null,
  dragPayload: null,
  copyDrag: null,
  suppressClickUntil: 0,
};

const ICONS = {
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>',
  target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
  columns: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="4" width="5.5" height="16" rx="1.2"/><rect x="9.75" y="4" width="5.5" height="16" rx="1.2"/><rect x="16.5" y="4" width="4.5" height="16" rx="1.2"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z"/><path d="M4 17.5h15M8 7h7M8 10.5h5"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="M13.5 6.5l3 3"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m14 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m10 6 6 6-6 6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-11Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="4.5" y="10" width="15" height="10.5" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg>',
  command: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M9 9V6a3 3 0 1 0-3 3h3Zm0 0h6m-6 0v6m6-6V6a3 3 0 1 1 3 3h-3Zm0 0v6m0 0h3a3 3 0 1 1-3 3v-3Zm-6 0H6a3 3 0 1 0 3 3v-3Z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1.2 1.2"/><path d="M14 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1.2-1.2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-.7 4"/><path d="M20 4.5V11h-6.2"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 1.8"/></svg>',
  milestone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 21V4"/><path d="M6 5h10.5l-2 4 2 4H6"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 4.5h9.5L19 9v10.5A1.5 1.5 0 0 1 17.5 21h-12A1.5 1.5 0 0 1 4 19.5v-13A2 2 0 0 1 5 4.5Z"/><path d="M14 4.5V9h4.5M8 13h7M8 16.5h5"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l16 16"/><path d="M9.8 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 4"/><path d="M6.7 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9.7 9.7 0 0 0 4.6-1.2"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11V9.5a3 3 0 0 1 3-3h13"/><path d="M7 20.5 4 17.5l3-3"/><path d="M20 13v1.5a3 3 0 0 1-3 3H4"/></svg>',
  blocked: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg>',
};

const THEME_IDS = ['midnight', 'paper', 'ember', 'ocean', 'forest', 'plum', 'mono'];
const LIGHT_THEMES = new Set(['paper', 'mono']);
const THEME_PREVIEWS = {
  midnight: { bg: '#0e100b', surface: '#151810', accent: '#c6f24e' },
  paper: { bg: '#f5f3ea', surface: '#fffdf6', accent: '#5f7d12' },
  ember: { bg: '#130e0b', surface: '#1b1310', accent: '#ff8a4c' },
  ocean: { bg: '#081116', surface: '#0e1a21', accent: '#5fd4ff' },
  forest: { bg: '#0a110d', surface: '#111a14', accent: '#9ce37d' },
  plum: { bg: '#100c15', surface: '#17111d', accent: '#d8a2ff' },
  mono: { bg: '#f2f2ee', surface: '#ffffff', accent: '#1a1a17' },
};

/* ---------------- Helpers ---------------- */

function lang() {
  return state.data?.settings?.language === 'de' ? 'de' : 'en';
}

function locale() {
  return lang() === 'de' ? 'de-DE' : 'en-GB';
}

function t(key, vars) {
  return translate(lang(), key, vars);
}

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function localDate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localTime(date = new Date()) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(dateStr, days) {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

function startOfWeek(dateStr) {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localDate(d);
}

function localDateFromIso(iso) {
  return localDate(new Date(iso));
}

function fmtDate(value, options = {}) {
  const date = typeof value === 'string' ? parseDateStr(value) : value;
  return new Intl.DateTimeFormat(locale(), options).format(date);
}

function fmtTime(iso) {
  return new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function fmtHours(seconds) {
  if (!seconds || seconds < 60) return '0 h';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const hours = seconds / 3600;
  return `${hours >= 10 ? Math.round(hours) : hours.toFixed(1)} h`;
}

function fmtClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function modKey() {
  return navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Ctrl';
}

function findTask(id) {
  return state.data.tasks.find((task) => task.id === id);
}

function findEvent(id) {
  return (state.data.calendarEvents || []).find((event) => event.id === id);
}

function isLocalEvent(event) {
  return Boolean(event && !event.source_id);
}

function eventSourceLabel(event) {
  return event.sourceName || t('calendar.copy');
}

function openTasks() {
  return state.data.tasks.filter((task) => task.status === 'open');
}

function priorityRank(task) {
  if (task.priority === 'high') return 0;
  if (task.priority === 'low') return 2;
  return 1;
}

function taskSort(a, b) {
  const byPriority = priorityRank(a) - priorityRank(b);
  if (byPriority !== 0) return byPriority;
  const timeA = a.scheduled_time || '99:99';
  const timeB = b.scheduled_time || '99:99';
  if (timeA !== timeB) return timeA.localeCompare(timeB);
  return a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
}

function tasksForDay(day) {
  return state.data.tasks.filter((task) => task.scheduled_date === day).sort(taskSort);
}

// Focus only offers today's open tasks; a task picked explicitly elsewhere
// stays selectable until the selection changes.
function focusTasks() {
  const today = state.data.today;
  return state.data.tasks
    .filter(
      (task) =>
        task.status === 'open' &&
        (task.scheduled_date === today || task.id === state.focusTaskId)
    )
    .sort(taskSort);
}

function externalEventsHidden() {
  return Boolean(state.data?.settings?.hideExternalEvents);
}

function hiddenSourceIds() {
  return new Set((state.data.calendarSources || []).filter((source) => source.hidden).map((source) => source.id));
}

function visibleCalendarEvents() {
  const events = (state.data.calendarEvents || []).filter((event) => !event.hidden);
  // Local copies are not external, so the global external toggle leaves them visible.
  if (externalEventsHidden()) return events.filter((event) => !event.source_id);
  const hiddenSources = hiddenSourceIds();
  return events.filter((event) => !hiddenSources.has(event.source_id));
}

function eventsForDay(day) {
  return visibleCalendarEvents()
    .filter((event) => localDateFromIso(event.starts_at) === day)
    .sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.starts_at.localeCompare(b.starts_at));
}

function recurrenceLabel(value) {
  return value && value !== 'none' ? t('recurrence.' + value) : '';
}

function eventMinutes(event) {
  const date = new Date(event.starts_at);
  return date.getHours() * 60 + date.getMinutes();
}

function taskMinutes(task) {
  const [hours, minutes] = String(task.scheduled_time || '').split(':').map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : 23 * 60 + 59;
}

function eventTimeLabel(event) {
  if (event.all_day) return t('calendar.allDay');
  const start = fmtTime(event.starts_at);
  if (!event.ends_at) return start;
  return `${start}–${fmtTime(event.ends_at)}`;
}

function sourceLabel(source) {
  if (source.kind === 'file') return t('calendar.local');
  if (source.kind === 'caldav') return 'CalDAV';
  return source.kind === 'url' ? 'ICS' : source.kind;
}

function syncLabel(source) {
  if (!source.last_synced) return t('calendar.neverSynced');
  return t('calendar.lastSync', { when: fmtTime(source.last_synced) });
}

function themeSetting() {
  const value = state.data?.settings?.theme;
  if (!value || value === 'dark') return 'midnight';
  if (value === 'light') return 'paper';
  if (value === 'system' || THEME_IDS.includes(value)) return value;
  return 'midnight';
}

function isLightTheme(value) {
  return LIGHT_THEMES.has(value);
}

function activeTheme() {
  const setting = themeSetting();
  if (setting === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'paper' : 'midnight';
  }
  return setting;
}

function applyTheme() {
  document.documentElement.dataset.theme = activeTheme();
}

function friendlyError(error) {
  const raw = error?.message || String(error);
  return raw.replace(/^Error invoking remote method '[^']+':\s*/, '');
}

/* ---------------- Boot ---------------- */

async function boot() {
  if (!api) {
    document.getElementById('view').innerHTML =
      '<div class="empty"><h3>Desktop only</h3><p>This interface needs the Electron shell. Run <code>npm start</code> inside the app folder.</p></div>';
    return;
  }

  try {
    state.meta = await api.getMeta();
    state.data = await api.getState();
  } catch (error) {
    document.getElementById('view').innerHTML = `<div class="empty"><h3>${esc(t('toast.error'))}</h3><p>${esc(friendlyError(error))}</p></div>`;
    return;
  }

  state.planWeek = state.data.weekStart;
  state.reviewWeek = state.data.weekStart;
  const now = new Date();
  state.calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  state.calSelected = state.data.today;

  applyTheme();
  render();
  startTicker();

  if (!state.data.settings.onboarded) showOnboarding();

  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (themeSetting() === 'system') {
      applyTheme();
      render();
    }
  });
}

/* ---------------- Render shell ---------------- */

function render() {
  if (!state.data) return;
  document.documentElement.lang = lang();
  document.title = 'Horvian';
  renderSidebar();
  renderTopbar();

  const pages = {
    today: renderToday,
    quests: renderQuests,
    plan: renderPlan,
    calendar: renderCalendar,
    focus: renderFocus,
    review: renderReview,
    settings: renderSettings,
  };

  const view = document.getElementById('view');
  view.innerHTML = (pages[state.route] || pages.today)();
  updateLive();
}

function renderSidebar() {
  const today = state.data.today;
  const todayOpen = state.data.tasks.filter((task) => task.status === 'open' && task.scheduled_date === today).length;
  const activeQuests = state.data.quests.filter((quest) => quest.status === 'active').length;

  const items = [
    { route: 'today', icon: 'sun', count: todayOpen },
    { route: 'quests', icon: 'target', count: activeQuests },
    { route: 'plan', icon: 'columns' },
    { route: 'calendar', icon: 'calendar' },
    { route: 'focus', icon: 'timer' },
    { route: 'review', icon: 'book' },
  ];

  document.getElementById('nav').innerHTML = items
    .map(
      (item) => `
      <button class="nav-item ${state.route === item.route ? 'active' : ''}" data-route="${item.route}" type="button">
        ${ICONS[item.icon]}
        <span>${esc(t('nav.' + item.route))}</span>
        ${item.count ? `<span class="nav-count">${item.count}</span>` : ''}
      </button>`
    )
    .join('');

  document.getElementById('settings-btn').innerHTML = ICONS.settings;
  document.getElementById('settings-btn').classList.toggle('active', state.route === 'settings');
  document.getElementById('theme-toggle').innerHTML = isLightTheme(activeTheme()) ? ICONS.moon : ICONS.sun;
  document.getElementById('sidebar-note').textContent = `${t('settings.offline')} · v${state.meta?.version || '1.0.0'}`;

  const mini = document.getElementById('mini-timer');
  if (state.data.running) {
    const elapsed = (Date.now() - Date.parse(state.data.running.started_at)) / 1000;
    mini.classList.remove('hidden');
    mini.dataset.route = 'focus';
    mini.innerHTML = `
      <span class="pulse"></span>
      <span class="mini-timer-label">${esc(t('focus.running'))}</span>
      <span class="mini-timer-time" data-live="mini-time">${fmtClock(elapsed)}</span>`;
  } else {
    mini.classList.add('hidden');
    mini.innerHTML = '';
  }
}

function renderTopbar() {
  document.getElementById('topbar-date').textContent = fmtDate(state.data.today, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  document.getElementById('new-task-btn').textContent = `+ ${t('task.add')}`;
  document.getElementById('cmd-hint-label').textContent = t('shortcut.command');
  document.getElementById('cmd-hint-key').textContent = `${modKey()} K`;
}

/* ---------------- Shared components ---------------- */

function questOptions(selected, includeEmpty = true) {
  const options = includeEmpty ? `<option value="" ${!selected ? 'selected' : ''}>${esc(t('common.noQuest'))}</option>` : '';
  return (
    options +
    state.data.quests
      .filter((quest) => quest.status === 'active' || quest.id === selected)
      .map((quest) => `<option value="${quest.id}" ${selected === quest.id ? 'selected' : ''}>${esc(quest.title)}</option>`)
      .join('')
  );
}

function taskRow(task, { showQuest = true, showActions = true } = {}) {
  const done = task.status === 'done';
  const color = task.questColor || 'muted';
  const meta = [];

  if (showQuest) {
    meta.push(
      task.questTitle
        ? `<span class="quest-tag"><span class="dot ${color}"></span><span>${esc(task.questTitle)}</span></span>`
        : `<span class="quest-tag"><span class="dot muted"></span><span>${esc(t('common.noQuest'))}</span></span>`
    );
  }
  if (task.scheduled_time) meta.push(`<span class="task-clock">${ICONS.clock}${esc(task.scheduled_time)}</span>`);
  if (task.priority === 'high') meta.push(`<span class="prio prio-high">${esc(t('priority.high'))}</span>`);
  if (task.priority === 'low') meta.push(`<span class="prio prio-low">${esc(t('priority.low'))}</span>`);
  if (task.notes) meta.push(`<span class="task-note-flag" title="${esc(task.notes)}">${ICONS.note}</span>`);
  if (task.estimate_minutes) meta.push(`<span>${task.estimate_minutes} ${t('common.minutes')}</span>`);
  if (task.recurrence && task.recurrence !== 'none')
    meta.push(`<span class="task-repeat" title="${esc(recurrenceLabel(task.recurrence))}">${ICONS.repeat}${esc(recurrenceLabel(task.recurrence))}</span>`);
  if (task.blocked)
    meta.push(`<span class="task-blocked" title="${esc(t('task.blockedByTitle', { title: task.blockedByTitle || '' }))}">${ICONS.lock}${esc(task.blockedByTitle || '')}</span>`);
  if (task.trackedSeconds > 0) meta.push(`<span class="task-time">${fmtHours(task.trackedSeconds)}</span>`);

  const actions = showActions
    ? `<span class="task-actions">
        ${done || task.blocked ? '' : `<button class="btn btn-ghost btn-sq" type="button" data-action="focus-task" data-id="${task.id}" title="${esc(t('today.startFocus'))}">${ICONS.play}</button>`}
        <button class="btn btn-ghost btn-sq" type="button" data-action="edit-task" data-id="${task.id}" title="${esc(t('common.edit'))}">${ICONS.pencil}</button>
        <button class="btn btn-ghost btn-sq" type="button" data-action="delete-task" data-id="${task.id}" title="${esc(t('common.delete'))}">${ICONS.trash}</button>
      </span>`
    : '';

  return `
    <div class="task ${done ? 'done' : ''} ${task.blocked ? 'is-blocked' : ''}" data-task="${task.id}">
      <button class="task-check" type="button" data-action="toggle-task" data-id="${task.id}" aria-label="${esc(t('common.completed'))}">${ICONS.check}</button>
      <div class="task-body">
        <span class="task-title">${esc(task.title)}</span>
        <span class="task-meta">${meta.join('<span>·</span>')}</span>
      </div>
      ${task.hoursLabel || ''}
      ${actions}
    </div>`;
}

function quickAddForm(day, placeholder = t('today.quickAdd')) {
  return `
    <form class="quick-add" data-form="task-quick" data-day="${day || ''}">
      <input name="title" type="text" placeholder="${esc(placeholder)}" autocomplete="off" />
      <select name="questId" aria-label="${esc(t('task.quest'))}">${questOptions(null)}</select>
      <button class="btn btn-primary btn-sm" type="submit">${ICONS.plus}</button>
    </form>`;
}

function emptyState(title, body, action = '') {
  return `<div class="empty"><h3>${esc(title)}</h3><p>${esc(body)}</p>${action}</div>`;
}

/* ---------------- Today ---------------- */

function renderToday() {
  const data = state.data;
  const today = data.today;
  const todays = tasksForDay(today);
  const open = todays.filter((task) => task.status === 'open');
  const done = todays.filter((task) => task.status === 'done');
  const inbox = data.tasks.filter((task) => !task.scheduled_date && task.status === 'open').sort(taskSort);
  const goalHours = Number(data.settings.dailyGoalHours) || 4;
  const goalSeconds = goalHours * 3600;
  const goalPct = Math.min(100, Math.round((data.stats.todaySeconds / goalSeconds) * 100));

  const byQuest = data.quests
    .filter((quest) => quest.hoursToday > 0)
    .sort((a, b) => b.hoursToday - a.hoursToday);
  const maxQuestHours = Math.max(0.01, ...byQuest.map((quest) => quest.hoursToday));

  const maxDay = Math.max(60, ...data.stats.last7.map((day) => day.seconds));

  const hoursList = byQuest.length
    ? `
      <div class="hours-list">
        ${byQuest
          .map(
            (quest) => `
          <div class="hours-row">
            <span class="name"><span class="dot ${quest.color}"></span><span>${esc(quest.title)}</span></span>
            <span class="val">${quest.hoursToday.toFixed(1)} h</span>
            <span class="bar"><span class="bar-fill ${quest.color}" style="width:${Math.max(3, (quest.hoursToday / maxQuestHours) * 100)}%"></span></span>
          </div>`
          )
          .join('')}
      </div>`
    : `<p class="muted" style="font-size:13px;margin:0">${esc(t('today.noHours'))}</p>`;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('today.eyebrow'))} · ${esc(fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1 class="page-title">${esc(t('today.title'))}</h1>
      </div>
    </section>

    <div class="stat-row">
      <div class="stat">
        <div class="stat-label">${esc(t('today.questTime'))}</div>
        <div class="stat-value">${fmtHours(data.stats.todaySeconds)}</div>
        <div class="stat-sub">${esc(t('today.goal'))} ${goalHours} h</div>
        <div class="bar" style="margin-top:9px"><div class="bar-fill" style="width:${goalPct}%"></div></div>
      </div>
      <div class="stat">
        <div class="stat-label">${esc(t('today.completedTasks'))}</div>
        <div class="stat-value">${data.stats.doneToday}</div>
        <div class="stat-sub">${fmtHours(data.stats.weekSeconds)} ${esc(t('quests.thisWeek')).toLowerCase()}</div>
      </div>
      <div class="stat">
        <div class="stat-label">${esc(t('today.streak'))}</div>
        <div class="stat-value">${data.stats.streak}<small> ${esc(t('today.streakUnit'))}</small></div>
        <div class="stat-sub">${data.stats.totalQuests} ${esc(t('nav.quests')).toLowerCase()}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="stack">
        <section class="card">
          <div class="section-title"><span>${esc(t('today.plan'))}</span><span>${open.length} ${esc(t('common.open')).toLowerCase()}</span></div>
          ${quickAddForm(today)}
          <div class="task-list" style="margin-top:10px">
            ${todays.length ? todays.map((task) => taskRow(task)).join('') : `<div class="task-empty">${esc(t('today.empty'))}</div>`}
          </div>
        </section>

        <section class="card">
          <div class="section-title"><span>${esc(t('today.inbox'))}</span><span>${inbox.length}</span></div>
          <div class="task-list">
            ${
              inbox.length
                ? inbox
                    .map(
                      (task) => `
                <div class="task ${task.blocked ? 'is-blocked' : ''}">
                  <button class="task-check" type="button" data-action="toggle-task" data-id="${task.id}" aria-label="${esc(t('common.completed'))}">${ICONS.check}</button>
                  <div class="task-body">
                    <span class="task-title">${esc(task.title)}</span>
                    <span class="task-meta">${task.questTitle ? `<span class="quest-tag"><span class="dot ${task.questColor || 'muted'}"></span><span>${esc(task.questTitle)}</span></span>` : esc(t('common.noQuest'))}${task.blocked ? ` · <span class="task-blocked">${ICONS.lock}${esc(task.blockedByTitle || '')}</span>` : ''}</span>
                  </div>
                  <button class="btn btn-ghost btn-sm" type="button" data-action="schedule-today" data-id="${task.id}">${esc(t('common.today'))}</button>
                  <button class="btn btn-ghost btn-sq" type="button" data-action="edit-task" data-id="${task.id}" title="${esc(t('common.edit'))}">${ICONS.pencil}</button>
                </div>`
                    )
                    .join('')
                : `<div class="task-empty">${esc(t('today.inboxEmpty'))}</div>`
            }
          </div>
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="section-title"><span>${esc(t('today.week'))}</span><span>${fmtHours(data.stats.weekSeconds)}</span></div>
          <div class="spark">
            ${data.stats.last7
              .map(
                (day) => `
              <div class="spark-col ${day.date === today ? 'is-today' : ''}" title="${esc(fmtDate(day.date, { weekday: 'long', day: 'numeric', month: 'short' }))}: ${fmtHours(day.seconds)}">
                <div class="spark-bar" style="height:${Math.max(3, (day.seconds / maxDay) * 100)}%"></div>
                <span class="spark-day">${esc(fmtDate(day.date, { weekday: 'narrow' }))}</span>
              </div>`
              )
              .join('')}
          </div>
        </section>

        <section class="card">
          <div class="section-title"><span>${esc(t('today.byQuest'))}</span></div>
          ${hoursList}
        </section>

        <section class="card tight">
          <div class="row" style="justify-content:space-between">
            <span class="stat-label">${esc(t('today.streak'))}</span>
            <span class="mono" style="font-size:12px;color:var(--muted)">${data.stats.streak} ${esc(t('today.streakUnit'))}</span>
          </div>
          <div class="bar" style="margin-top:10px"><div class="bar-fill" style="width:${Math.min(100, (data.stats.streak / 30) * 100)}%"></div></div>
        </section>
      </div>
    </div>`;
}

/* ---------------- Quests ---------------- */

function renderQuests() {
  const quests = state.data.quests;
  const active = quests.filter((quest) => quest.status === 'active');
  const archived = quests.filter((quest) => quest.status !== 'active');

  const card = (quest) => {
    const target = Number(quest.target_hours) || 0;
    const pct = target ? Math.min(100, Math.round((quest.hoursTotal / target) * 100)) : 0;
    return `
      <article class="quest-card ${quest.status !== 'active' ? 'archived' : ''}" data-color="${quest.color}" data-action="open-quest" data-id="${quest.id}">
        <div class="quest-card-top">
          <div style="min-width:0">
            <h3 class="quest-name">${esc(quest.title)}</h3>
            ${quest.description ? `<p class="quest-desc">${esc(quest.description)}</p>` : ''}
          </div>
          <span class="dot ${quest.color}" style="margin-top:8px"></span>
        </div>
        <div>
          <div class="quest-nums">
            <span>${esc(t('quests.total'))} <strong>${quest.hoursTotal.toFixed(1)} h</strong></span>
            <span>${target ? `${esc(t('quests.target'))} <strong>${target} h</strong>` : esc(t('quests.noTarget'))}</span>
          </div>
          <div class="bar" style="margin-top:7px"><div class="bar-fill ${quest.color}" style="width:${pct}%"></div></div>
        </div>
        <div class="quest-foot">
          <span class="left">${quest.openTasks} ${esc(t('quests.openTasks'))} · ${quest.hoursWeek.toFixed(1)} h ${esc(t('quests.thisWeek')).toLowerCase()}${quest.milestonesTotal ? ` · ${quest.milestonesDone}/${quest.milestonesTotal} ${esc(t('quests.milestones')).toLowerCase()}` : ''}</span>
          <span class="btn btn-ghost btn-sm">${esc(t('common.open'))} ${ICONS.arrow}</span>
        </div>
      </article>`;
  };

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('quests.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('quests.title'))}</h1>
        <p class="page-sub">${esc(t('quests.subtitle'))}</p>
      </div>
      <button class="btn btn-primary" type="button" data-action="new-quest">${ICONS.plus} ${esc(t('quests.new'))}</button>
    </section>

    ${
      quests.length
        ? `<div class="quest-grid">${[...active, ...archived].map(card).join('')}</div>`
        : emptyState(t('quests.empty'), t('quests.subtitle'), `<button class="btn btn-primary" type="button" data-action="new-quest">${ICONS.plus} ${esc(t('quests.new'))}</button>`)
    }`;
}

/* ---------------- Plan ---------------- */

function renderPlan() {
  const weekStart = state.planWeek || state.data.weekStart;
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const backlog = openTasks().filter((task) => !task.scheduled_date);

  const chip = (task) => `
    <div class="chip ${task.status === 'done' ? 'done' : ''} ${task.priority === 'high' ? 'is-priority' : ''} ${task.blocked ? 'is-blocked' : ''}" ${task.status === 'open' ? 'draggable="true"' : ''} data-task-id="${task.id}" data-color="${task.questColor || ''}" data-action="open-task" data-id="${task.id}" title="${esc(task.title)}">
      ${task.scheduled_time ? `<span class="chip-time">${esc(task.scheduled_time)}</span>` : ''}<span class="chip-title">${esc(task.title)}</span>
    </div>`;

  const dayColumn = (day) => {
    const tasks = tasksForDay(day);
    return `
      <div class="day-col ${day === state.data.today ? 'today' : ''} ${tasks.length ? '' : 'is-empty'}" data-drop="${day}">
        <div class="day-head">
          <span class="day-name">${esc(fmtDate(day, { weekday: 'short' }))}</span>
          <span class="day-num">${parseDateStr(day).getDate()}</span>
        </div>
        <div class="day-tasks">
          ${tasks.map(chip).join('')}
          <span class="day-empty-hint">${esc(t('plan.drop'))}</span>
        </div>
        <button class="day-add" type="button" data-action="add-task-day" data-day="${day}">+ ${esc(t('common.add'))}</button>
      </div>`;
  };

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('plan.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('plan.title'))}</h1>
        <p class="page-sub">${esc(t('plan.subtitle'))}</p>
      </div>
      <button class="btn" type="button" data-action="new-task">${ICONS.plus} ${esc(t('task.add'))}</button>
    </section>

    <div class="plan-toolbar">
      <div class="row">
        <button class="btn btn-ghost btn-sq" type="button" data-action="plan-prev" title="${esc(t('plan.prev'))}">${ICONS.left}</button>
        <span class="week-label">${esc(fmtDate(weekStart, { day: 'numeric', month: 'short' }))} – ${esc(fmtDate(addDays(weekStart, 6), { day: 'numeric', month: 'short' }))}</span>
        <button class="btn btn-ghost btn-sq" type="button" data-action="plan-next" title="${esc(t('plan.next'))}">${ICONS.right}</button>
      </div>
      <div class="row">
        <button class="btn btn-sm ${weekStart === state.data.weekStart ? 'hidden' : ''}" type="button" data-action="plan-now">${esc(t('plan.thisWeek'))}</button>
        <span class="muted" style="font-size:11.5px">${esc(t('plan.dragHint'))}</span>
      </div>
    </div>

    <div class="plan-wrap">
      <aside class="backlog card tight" data-drop="backlog">
        <div class="section-title"><span>${esc(t('plan.backlog'))}</span><span>${backlog.length}</span></div>
        <div class="day-tasks">
          ${
            backlog.length
              ? backlog
                  .map(
                    (task) => `<div class="chip ${task.priority === 'high' ? 'is-priority' : ''} ${task.blocked ? 'is-blocked' : ''}" draggable="true" data-task-id="${task.id}" data-color="${task.questColor || ''}" data-action="open-task" data-id="${task.id}" title="${esc(task.title)}">
          ${task.scheduled_time ? `<span class="chip-time">${esc(task.scheduled_time)}</span>` : ''}<span class="chip-title">${esc(task.title)}</span>
        </div>`
                  )
                  .join('')
              : `<span class="day-empty-hint always">${esc(t('plan.backlogEmpty'))}</span>`
          }
        </div>
      </aside>

      <div class="week-grid">
        ${days.map(dayColumn).join('')}
      </div>
    </div>`;
}

/* ---------------- Calendar ---------------- */

const WEEK_HOUR_PX = 56;

function calendarModeSwitch() {
  return `<div class="segmented cal-mode" role="group" aria-label="${esc(t('calendar.view'))}">
    <button type="button" class="${state.calMode === 'month' ? 'active' : ''}" data-action="cal-mode" data-mode="month">${esc(t('calendar.month'))}</button>
    <button type="button" class="${state.calMode === 'week' ? 'active' : ''}" data-action="cal-mode" data-mode="week">${esc(t('calendar.week'))}</button>
  </div>`;
}

function calendarSourceStrip(sources) {
  if (!sources.length) {
    return `<div class="cal-hintline">${ICONS.calendar}<span>${esc(t('calendar.hint'))}</span></div>`;
  }
  return `<div class="cal-source-strip">
    ${sources
      .map(
        (source) => `<span class="cal-source-wrap ${source.hidden ? 'is-hidden' : ''}">
          <button class="cal-source" type="button" data-action="calendar-connect" title="${esc(syncLabel(source))}">
            <span class="dot ${source.color}"></span>${esc(source.name)}
            ${source.kind === 'caldav' ? `<span class="cal-source-badge">CalDAV${source.push_tasks ? ' \u2194' : ''}</span>` : ''}
          </button>
          <button class="cal-source-eye" type="button" data-action="toggle-source" data-id="${source.id}" title="${esc(source.hidden ? t('calendar.showSource') : t('calendar.hideSource'))}" aria-label="${esc(source.hidden ? t('calendar.showSource') : t('calendar.hideSource'))}">${source.hidden ? ICONS.eyeOff : ICONS.eye}</button>
        </span>`
      )
      .join('')}
  </div>`;
}

function calendarActionBar(sources, hiddenCount) {
  return `<div class="cal-bar">
    <span class="cal-drag-hint">${esc(t('calendar.dragHint'))}</span>
    <div class="cal-actions" role="group" aria-label="${esc(t('calendar.viewOptions'))}">
      ${
        sources.length
          ? `<button class="btn btn-sm ${externalEventsHidden() ? 'is-active' : ''}" type="button" data-action="toggle-external-events" aria-pressed="${externalEventsHidden() ? 'true' : 'false'}">${externalEventsHidden() ? ICONS.eye : ICONS.eyeOff} ${esc(externalEventsHidden() ? t('calendar.showExternal') : t('calendar.hideExternal'))}</button>`
          : ''
      }
      <span class="cal-hidden-slot ${hiddenCount ? '' : 'is-empty'}"><button class="btn btn-sm" type="button" ${hiddenCount ? 'data-action="calendar-connect"' : 'disabled aria-hidden="true" tabindex="-1"'}>${ICONS.eyeOff} ${esc(t('calendar.hiddenCount', { count: hiddenCount }))}</button></span>
      ${
        sources.length
          ? `<button class="btn btn-sm" type="button" data-action="calendar-sync">${ICONS.refresh} ${esc(t('calendar.sync'))}</button>`
          : ''
      }
      <button class="btn btn-sm ${sources.length ? '' : 'btn-primary'}" type="button" data-action="calendar-connect">${ICONS.link} ${esc(t('calendar.connect'))}</button>
    </div>
  </div>`;
}

function layoutWeekItems(items) {
  const sorted = items.slice().sort((a, b) => a.start - b.start || b.end - a.end);
  const laneEnds = [];
  const placed = sorted.map((item) => {
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    return { ...item, lane };
  });
  const laneCount = Math.max(1, laneEnds.length);
  return placed.map((item) => ({ ...item, laneCount }));
}

function renderCalendar() {
  return state.calMode === 'week' ? renderCalendarWeek() : renderCalendarMonth();
}

function renderCalendarWeek() {
  const weekStart = state.calWeek || startOfWeek(state.calSelected || state.data.today);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const sources = state.data.calendarSources || [];
  const hiddenCount = (state.data.calendarEvents || []).filter((event) => event.hidden).length;
  const allEvents = visibleCalendarEvents();

  const dayData = days.map((day) => {
    const events = allEvents.filter((event) => localDateFromIso(event.starts_at) === day);
    const tasks = tasksForDay(day);
    const allDayEvents = events
      .filter((event) => event.all_day)
      .map((event) => ({
        kind: 'event',
        id: event.id,
        title: event.title || t('calendar.untitled'),
        color: event.sourceColor || 'sky',
      }));
    const allDayTasks = tasks
      .filter((task) => !task.scheduled_time)
      .map((task) => ({
        kind: 'task',
        id: task.id,
        title: task.title,
        color: task.questColor || 'muted',
        done: task.status === 'done',
        blocked: task.blocked,
        recurrence: task.recurrence,
      }));
    const timed = [];
    for (const event of events.filter((item) => !item.all_day)) {
      const startDate = new Date(event.starts_at);
      const start = startDate.getHours() * 60 + startDate.getMinutes();
      const endDate = event.ends_at ? new Date(event.ends_at) : null;
      let end = endDate && localDate(endDate) === day ? endDate.getHours() * 60 + endDate.getMinutes() : start + 45;
      if (end <= start) end = start + 30;
      timed.push({
        kind: 'event',
        id: event.id,
        title: event.title || t('calendar.untitled'),
        color: event.sourceColor || 'sky',
        start,
        end,
        meta: event.location || event.sourceName || '',
      });
    }
    for (const task of tasks.filter((item) => item.scheduled_time)) {
      const start = taskMinutes(task);
      const end = start + Math.max(15, Number(task.estimate_minutes) || 45);
      timed.push({
        kind: 'task',
        id: task.id,
        title: task.title,
        color: task.questColor || 'muted',
        start,
        end: Math.min(24 * 60, end),
        done: task.status === 'done',
        blocked: task.blocked,
        recurrence: task.recurrence,
        draggable: task.status === 'open',
        meta: task.questTitle || '',
      });
    }
    return { day, allDayEvents, allDayTasks, items: layoutWeekItems(timed) };
  });

  // Bounds include hidden events so hiding or showing a calendar never resizes the grid.
  const allWeekEvents = (state.data.calendarEvents || []).filter(
    (event) => !event.all_day && days.includes(localDateFromIso(event.starts_at))
  );
  const starts = [
    ...dayData.flatMap((day) => day.items.map((item) => item.start)),
    ...allWeekEvents.map(eventMinutes),
  ];
  const ends = [
    ...dayData.flatMap((day) => day.items.map((item) => item.end)),
    ...allWeekEvents.map((event) => {
      const start = eventMinutes(event);
      const endDate = event.ends_at ? new Date(event.ends_at) : null;
      const end =
        endDate && localDate(endDate) === localDateFromIso(event.starts_at)
          ? endDate.getHours() * 60 + endDate.getMinutes()
          : start + 45;
      return end > start ? end : start + 30;
    }),
  ];
  const startHour = Math.max(0, Math.min(7, Math.floor((starts.length ? Math.min(...starts) : 9 * 60) / 60)));
  const endHour = Math.min(24, Math.max(22, Math.ceil((ends.length ? Math.max(...ends) : 18 * 60) / 60) + 1));
  const hours = Array.from({ length: Math.max(1, endHour - startHour) }, (_, index) => startHour + index);
  const gridHeight = hours.length * WEEK_HOUR_PX;
  state.weekMeta = { startHour, hourHeight: WEEK_HOUR_PX, hours: hours.length };

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const pxPerMinute = WEEK_HOUR_PX / 60;

  const block = (item) => {
    const top = Math.max(0, (item.start - startHour * 60) * pxPerMinute);
    const height = Math.max(22, (item.end - item.start) * pxPerMinute);
    const width = 100 / item.laneCount;
    const label = `${pad(Math.floor(item.start / 60))}:${pad(item.start % 60)}`;
    const draggable = item.kind === 'event' || item.draggable;
    return `<button class="week-block ${item.kind === 'event' ? 'is-event' : 'is-task'} ${item.done ? 'done' : ''} ${item.blocked ? 'is-blocked' : ''}" type="button"
      style="top:${top.toFixed(1)}px;height:${height.toFixed(1)}px;left:calc(${(item.lane * width).toFixed(2)}% + 2px);width:calc(${width.toFixed(2)}% - 4px)"
      ${draggable ? 'draggable="true"' : ''} data-kind="${item.kind}" data-event-id="${item.kind === 'event' ? item.id : ''}" data-task-id="${item.kind === 'task' ? item.id : ''}" data-action="${item.kind === 'event' ? 'open-event' : 'open-task'}" data-id="${item.id}" title="${esc(item.title)}">
      <span class="week-block-top"><span class="week-block-time">${label}</span>${item.recurrence && item.recurrence !== 'none' ? `<span class="week-block-icon">${ICONS.repeat}</span>` : ''}${item.blocked ? `<span class="week-block-icon">${ICONS.lock}</span>` : ''}</span>
      <span class="week-block-title">${esc(item.title)}</span>
      ${item.meta ? `<span class="week-block-meta">${esc(item.meta)}</span>` : ''}
    </button>`;
  };

  const dayColumns = dayData
    .map(
      (data) => `<div class="week-col ${data.day === state.data.today ? 'is-today' : ''}" data-drop-day="${data.day}">
      ${
        data.day === state.data.today && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60
          ? `<span class="week-now" style="top:${((nowMinutes - startHour * 60) * pxPerMinute).toFixed(1)}px"></span>`
          : ''
      }
      ${data.items.map(block).join('')}
    </div>`
    )
    .join('');

  const selectedTasks = tasksForDay(state.calSelected);
  const selectedEvents = eventsForDay(state.calSelected);
  const eventRows = selectedEvents
    .map(
      (event) => `<button class="agenda-event" type="button" data-action="open-event" data-id="${event.id}">
        <span class="agenda-time">${esc(event.all_day ? t('calendar.allDay') : fmtTime(event.starts_at))}</span>
        <span class="agenda-body"><span class="agenda-title">${esc(event.title || t('calendar.untitled'))}</span><span class="agenda-meta">${esc(eventSourceLabel(event))}</span></span>
      </button>`
    )
    .join('');

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('calendar.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('calendar.title'))}</h1>
        <p class="page-sub">${esc(t('calendar.weekSubtitle'))}</p>
      </div>
    </section>

    <div class="cal-toolbar">
      <div class="row wrap">
        <button class="btn btn-ghost btn-sq" type="button" data-action="cal-prev" title="${esc(t('plan.prev'))}">${ICONS.left}</button>
        <span class="week-label">${esc(fmtDate(weekStart, { day: 'numeric', month: 'short' }))} – ${esc(fmtDate(addDays(weekStart, 6), { day: 'numeric', month: 'short' }))}</span>
        <button class="btn btn-ghost btn-sq" type="button" data-action="cal-next" title="${esc(t('plan.next'))}">${ICONS.right}</button>
        <button class="btn btn-sm" type="button" data-action="cal-today">${esc(t('common.today'))}</button>
        ${calendarModeSwitch()}
      </div>
      ${calendarActionBar(sources, hiddenCount)}
    </div>

    ${calendarSourceStrip(sources)}

    <div class="week-view">
      <div class="week-allday">
        <div class="week-gutter">${esc(t('calendar.allDay'))}</div>
        ${dayData
          .map(
            (data) => `<div class="week-allday-cell" data-drop-allday="${data.day}">
              ${data.allDayEvents
                .map(
                  (item) => `<button class="week-allday-chip is-event" type="button" draggable="true" data-kind="event" data-event-id="${item.id}" data-action="open-event" data-id="${item.id}" title="${esc(item.title)}"><span class="dot ${item.color}"></span>${esc(item.title)}</button>`
                )
                .join('')}
              ${data.allDayTasks
                .map(
                  (item) => `<button class="week-allday-chip is-task ${item.done ? 'done' : ''} ${item.blocked ? 'is-blocked' : ''}" type="button" ${item.done ? '' : 'draggable="true"'} data-kind="task" data-task-id="${item.id}" data-action="open-task" data-id="${item.id}" title="${esc(item.title)}"><span class="dot ${item.color}"></span>${esc(item.title)}</button>`
                )
                .join('')}
            </div>`
          )
          .join('')}
      </div>

      <div class="week-head">
        <div class="week-gutter"></div>
        ${days
          .map(
            (day) => `<button class="week-day-head ${day === state.data.today ? 'is-today' : ''} ${day === state.calSelected ? 'selected' : ''}" type="button" data-action="cal-select" data-date="${day}">
              <span>${esc(fmtDate(day, { weekday: 'short' }))}</span><strong>${parseDateStr(day).getDate()}</strong>
            </button>`
          )
          .join('')}
      </div>

      <div class="week-scroll" style="--hour-h:${WEEK_HOUR_PX}px;--grid-h:${gridHeight}px">
        <div class="week-hours">
          ${hours.map((hour) => `<span style="top:${(hour - startHour) * WEEK_HOUR_PX}px">${pad(hour)}:00</span>`).join('')}
        </div>
        <div class="week-columns">
          ${dayColumns}
        </div>
      </div>
    </div>

    <div class="cal-detail">
      <section class="card">
        <div class="section-title">
          <span>${esc(t('calendar.selected'))} · ${esc(fmtDate(state.calSelected, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
          <span>${selectedTasks.length + selectedEvents.length}</span>
        </div>
        ${selectedEvents.length ? `<div class="agenda-list">${eventRows}</div>` : ''}
        ${quickAddForm(state.calSelected, t('calendar.addToDay'))}
        <div class="task-list" style="margin-top:10px">
          ${
            selectedTasks.length
              ? selectedTasks.map((task) => taskRow(task)).join('')
              : `<div class="task-empty">${esc(t('calendar.noTasks'))}</div>`
          }
        </div>
      </section>
    </div>`;
}

function renderCalendarMonth() {
  const monthDate = state.calMonth || new Date();
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const sources = state.data.calendarSources || [];
  const hiddenCount = (state.data.calendarEvents || []).filter((event) => event.hidden).length;

  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const current = new Date(start);
    current.setDate(start.getDate() + i);
    const key = localDate(current);
    const tasks = tasksForDay(key);
    const events = eventsForDay(key);
    const seconds = state.data.dayHours[key] || 0;
    const isOther = current.getMonth() !== month;
    const isToday = key === state.data.today;
    const selected = key === state.calSelected;

    const items = [
      ...events.map((event) => ({
        kind: 'event',
        id: event.id,
        title: event.title || t('calendar.untitled'),
        color: event.sourceColor || 'sky',
        label: event.all_day ? '' : fmtTime(event.starts_at),
        minutes: event.all_day ? -1 : eventMinutes(event),
        converted: Boolean(event.converted_task_id),
        allDay: Boolean(event.all_day),
        done: false,
      })),
      ...tasks.map((task) => ({
        kind: 'task',
        id: task.id,
        title: task.title,
        color: task.questColor || 'muted',
        label: task.scheduled_time || '',
        minutes: task.scheduled_time ? taskMinutes(task) : -1,
        converted: false,
        status: task.status,
        done: task.status === 'done',
      })),
    ].sort((a, b) => (a.minutes === b.minutes ? a.title.localeCompare(b.title) : a.minutes - b.minutes));

    const shown = items.slice(0, 3);
    cells.push(`
      <div class="cal-cell ${isOther ? 'other' : ''} ${isToday ? 'today' : ''} ${selected ? 'selected' : ''} ${events.length ? 'has-events' : ''}" role="button" tabindex="0" data-action="cal-select" data-date="${key}" data-drop-month="${key}">
        <span class="cal-date"><span>${current.getDate()}</span>${seconds >= 60 ? `<span class="cal-hours">${fmtHours(seconds)}</span>` : ''}</span>
        ${shown
          .map(
            (item) => `<span class="cal-item ${item.kind === 'event' ? 'is-event' : ''} ${item.done ? 'done' : ''}" draggable="${item.kind === 'event' || item.status === 'open' ? 'true' : 'false'}" data-kind="${item.kind}" data-event-id="${item.kind === 'event' ? item.id : ''}" data-task-id="${item.kind === 'task' ? item.id : ''}" data-action="${item.kind === 'event' ? 'open-event' : 'open-task'}" data-id="${item.id}" title="${esc(item.title)}">
              <span class="dot ${item.color}"></span>
              ${item.label ? `<span class="cal-time">${esc(item.label)}</span>` : ''}
              <span class="cal-title">${esc(item.title)}</span>
              ${item.converted ? `<span class="cal-linked">${ICONS.check}</span>` : ''}
            </span>`
          )
          .join('')}
        ${items.length > 3 ? `<span class="cal-more">+${items.length - 3} ${esc(t('calendar.more'))}</span>` : ''}
      </div>`);
  }

  const dow = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(state.data.today), index))
    .map((day) => `<div class="cal-dow">${esc(fmtDate(day, { weekday: 'short' }))}</div>`)
    .join('');

  const selectedTasks = tasksForDay(state.calSelected);
  const selectedEvents = eventsForDay(state.calSelected);

  const eventRows = selectedEvents
    .map((event) => {
      const converted = event.converted_task_id ? findTask(event.converted_task_id) : null;
      return `
        <button class="agenda-event ${converted ? 'is-planned' : ''}" type="button" data-action="open-event" data-id="${event.id}">
          <span class="agenda-time">${esc(event.all_day ? t('calendar.allDay') : fmtTime(event.starts_at))}</span>
          <span class="agenda-body">
            <span class="agenda-title">${esc(event.title || t('calendar.untitled'))}</span>
            <span class="agenda-meta">${esc(eventSourceLabel(event))}${event.location ? ` · ${esc(event.location)}` : ''}</span>
          </span>
          <span class="agenda-badge ${converted ? 'is-done' : ''}">${converted ? `${ICONS.check}${esc(t('calendar.openTask'))}` : esc(t('calendar.toTask'))}</span>
        </button>`;
    })
    .join('');

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('calendar.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('calendar.title'))}</h1>
        <p class="page-sub">${esc(t('calendar.subtitle'))}</p>
      </div>
    </section>

    <div class="cal-toolbar">
      <div class="row">
        <button class="btn btn-ghost btn-sq" type="button" data-action="cal-prev" title="${esc(t('plan.prev'))}">${ICONS.left}</button>
        <span class="week-label">${esc(fmtDate(first, { month: 'long', year: 'numeric' }))}</span>
        <button class="btn btn-ghost btn-sq" type="button" data-action="cal-next" title="${esc(t('plan.next'))}">${ICONS.right}</button>
        <button class="btn btn-sm" type="button" data-action="cal-today">${esc(t('common.today'))}</button>
        ${calendarModeSwitch()}
      </div>
      ${calendarActionBar(sources, hiddenCount)}
    </div>

    ${calendarSourceStrip(sources)}

    <div class="cal-grid">
      ${dow}
      ${cells.join('')}
    </div>

    <div class="cal-detail">
      <section class="card">
        <div class="section-title">
          <span>${esc(t('calendar.selected'))} · ${esc(fmtDate(state.calSelected, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
          <span>${selectedTasks.length + selectedEvents.length}</span>
        </div>
        ${selectedEvents.length ? `<div class="agenda-list">${eventRows}</div>` : ''}
        ${quickAddForm(state.calSelected, t('calendar.addToDay'))}
        <div class="task-list" style="margin-top:10px">
          ${
            selectedTasks.length
              ? selectedTasks.map((task) => taskRow(task)).join('')
              : `<div class="task-empty">${esc(t('calendar.noTasks'))}</div>`
          }
        </div>
      </section>
    </div>`;
}

/* ---------------- Focus ---------------- */

function renderFocus() {
  const data = state.data;
  const running = data.running;
  const sessions = data.entries.filter(
    (entry) => entry.ended_at && localDateFromIso(entry.started_at) === data.today
  );

  const sessionList = sessions.length
    ? `<div class="session-list">
        ${sessions
          .map((entry) => {
            const seconds = (Date.parse(entry.ended_at) - Date.parse(entry.started_at)) / 1000;
            return `
              <div class="session-row">
                <span>${esc(entry.taskTitle || t('common.untitled'))}</span>
                <span class="timeline">${fmtTime(entry.started_at)} – ${fmtTime(entry.ended_at)}</span>
                <span class="mono">${fmtHours(seconds)}</span>
              </div>`;
          })
          .join('')}
      </div>`
    : `<div class="task-empty">${esc(t('focus.noSessions'))}</div>`;

  const aurora = `<div class="focus-aurora" aria-hidden="true">
    <span class="orb orb-a"></span><span class="orb orb-b"></span><span class="orb orb-c"></span>
    <span class="focus-grid"></span>
  </div>`;

  if (running) {
    const elapsed = (Date.now() - Date.parse(running.started_at)) / 1000;
    const plannedMinutes = running.planned_minutes || 25;
    const plannedSeconds = plannedMinutes * 60;
    const progress = Math.min(1, elapsed / plannedSeconds);
    const remaining = plannedSeconds - elapsed;
    const sub =
      remaining >= 0
        ? `${Math.ceil(remaining / 60)} ${t('focus.min')} ${t('focus.remaining')}`
        : `${Math.ceil(-remaining / 60)} ${t('focus.min')} ${t('focus.over')}`;
    const endTime = new Date(Date.parse(running.started_at) + plannedSeconds * 1000);
    const circumference = 2 * Math.PI * 146;

    return `
      <div class="focus-page">
        ${aurora}
        <div class="focus-hero">
          <div class="focus-ring focus-orbit">
            <svg class="focus-dial" viewBox="0 0 320 320" aria-hidden="true">
              <circle class="dial-track" cx="160" cy="160" r="146" />
              <circle class="dial-value" cx="160" cy="160" r="146" style="stroke-dasharray:${circumference.toFixed(1)};stroke-dashoffset:${(circumference * (1 - progress)).toFixed(1)}" />
            </svg>
            <div class="focus-core">
              <span class="focus-kicker"><span class="live-dot"></span>${esc(t('focus.running'))}</span>
              <div class="focus-time" data-live="focus-time">${fmtClock(elapsed)}</div>
              <div class="focus-sub" data-live="focus-sub">${esc(sub)}</div>
              <div class="focus-until">${esc(t('focus.until', { time: fmtTime(endTime.toISOString()) }))}</div>
            </div>
          </div>

          <div class="focus-now">
            <p class="focus-eyebrow">${esc(t('focus.oneThing'))}</p>
            <div class="focus-task">${esc(running.taskTitle || t('common.untitled'))}</div>
            <div class="focus-tags">
              ${
                running.questTitle
                  ? `<span class="quest-tag"><span class="dot ${running.questColor || 'muted'}"></span><span>${esc(running.questTitle)}</span></span>`
                  : `<span class="quest-tag"><span class="dot muted"></span><span>${esc(t('common.noQuest'))}</span></span>`
              }
              <span class="focus-pill">${esc(t('focus.plannedFor', { min: plannedMinutes }))}</span>
            </div>
          </div>

          <div class="row wrap focus-actions">
            <button class="btn btn-primary focus-btn-main" type="button" data-action="stop-save">${ICONS.check} ${esc(t('focus.stopSave'))}</button>
            <button class="btn" type="button" data-action="stop-complete">${esc(t('focus.stopComplete'))}</button>
            <button class="btn btn-ghost" type="button" data-action="discard-focus">${esc(t('focus.discard'))}</button>
          </div>
        </div>

        <section class="card focus-sessions">
          <div class="section-title"><span>${esc(t('focus.sessionsToday'))}</span><span>${fmtHours(data.stats.todaySeconds)}</span></div>
          ${sessionList}
        </section>
      </div>`;
  }

  const picks = focusTasks();
  if (!picks.some((task) => task.id === state.focusTaskId)) {
    state.focusTaskId = (picks.find((task) => !task.blocked) || picks[0])?.id || null;
  }
  const selectedTask = picks.find((task) => task.id === state.focusTaskId) || null;
  const blockedSelected = Boolean(selectedTask?.blocked);

  const durations = [15, 25, 45, 60];
  const customActive = !durations.includes(Number(state.focusDuration));

  const picker = picks.length
    ? `<div class="focus-task-pick">
        ${picks
          .map(
            (task, index) => `
          <button class="pick-row ${task.id === state.focusTaskId ? 'active' : ''} ${task.blocked ? 'is-blocked' : ''}" type="button" data-action="pick-task" data-id="${task.id}" ${task.blocked ? 'disabled' : ''}>
            <span class="pick-index">${task.blocked ? ICONS.lock : pad(index + 1)}</span>
            <span class="pick-title">${esc(task.title)}</span>
            <span class="meta">${task.blocked ? esc(t('task.blockedByTitle', { title: task.blockedByTitle || '' })) : `${task.scheduled_time ? `${esc(task.scheduled_time)} · ` : ''}${task.questTitle ? esc(task.questTitle) : esc(t('common.noQuest'))}`}</span>
          </button>`
          )
          .join('')}
      </div>`
    : emptyState(t('focus.pickEmpty'), t('focus.pickEmpty'), `<button class="btn btn-primary" type="button" data-action="new-task">${ICONS.plus} ${esc(t('task.add'))}</button>`);

  return `
    <div class="focus-page">
      ${aurora}
      <div class="focus-hero focus-hero-idle">
        <p class="focus-eyebrow">${esc(t('focus.eyebrow'))}</p>
        <h1 class="focus-headline">${esc(t('focus.title'))}<span class="focus-dot">.</span></h1>
        <p class="focus-subtitle">${esc(t('focus.startHint'))}</p>

        <div class="focus-idle">
          <div class="focus-pick-card">
            <div class="section-title"><span>${esc(t('focus.pick'))}</span><span>${picks.length}</span></div>
            ${picker}
          </div>

          <div class="focus-setup">
            <span class="focus-setup-label">${esc(t('focus.duration'))}</span>
            <div class="focus-durations">
              ${durations
                .map(
                  (minutes) => `<button type="button" class="${Number(state.focusDuration) === minutes ? 'active' : ''}" data-action="set-duration" data-min="${minutes}">
                    <strong>${minutes}</strong><span>${esc(t('focus.min'))}</span>
                  </button>`
                )
                .join('')}
            </div>
            <div class="focus-start-row">
              <input class="input" id="focus-custom" type="number" min="1" max="240" step="5" placeholder="${esc(t('focus.custom'))}" value="${customActive ? Number(state.focusDuration) : ''}" />
              <button class="btn btn-primary focus-start" type="button" data-action="start-focus" ${picks.length && !blockedSelected ? '' : 'disabled'}>${ICONS.play} ${esc(t('focus.start'))}</button>
              ${blockedSelected ? `<p class="hintline" style="margin-top:8px">${esc(t('task.blockedHint'))}</p>` : ''}
            </div>
          </div>
        </div>
      </div>

      <section class="card focus-sessions">
        <div class="section-title"><span>${esc(t('focus.sessionsToday'))}</span><span>${fmtHours(data.stats.todaySeconds)}</span></div>
        ${sessionList}
      </section>
    </div>`;
}

/* ---------------- Review ---------------- */

function renderReview() {
  const weekStart = state.reviewWeek || state.data.weekStart;
  const stats = state.weekStats && state.weekStats.weekStart === weekStart ? state.weekStats : null;
  const review = state.data.reviews.find((item) => item.week_start === weekStart) || {};

  const maxHours = stats ? Math.max(0.01, ...stats.byQuest.map((quest) => quest.hours)) : 1;

  const bars = stats
    ? stats.byQuest.length && stats.byQuest.some((quest) => quest.hours > 0)
      ? `<div class="hours-list">
          ${stats.byQuest
            .slice()
            .sort((a, b) => b.hours - a.hours)
            .map(
              (quest) => `
            <div class="hours-row">
              <span class="name"><span class="dot ${quest.color}"></span><span>${esc(quest.title === 'No quest' ? t('common.noQuest') : quest.title)}</span></span>
              <span class="val">${quest.hours.toFixed(1)} h</span>
              <span class="bar"><span class="bar-fill ${quest.color}" style="width:${Math.max(2, (quest.hours / maxHours) * 100)}%"></span></span>
            </div>`
            )
            .join('')}
        </div>`
      : `<p class="muted" style="font-size:13px;margin:0">${esc(t('today.noHours'))}</p>`
    : `<p class="muted" style="font-size:13px;margin:0">…</p>`;

  const rating = Number(review.rating) || 0;
  const heat = state.data.stats.focusByHour || Array.from({ length: 24 }, () => 0);
  const heatMax = Math.max(1, ...heat);
  const peakHour = heat.indexOf(Math.max(...heat));
  const weekEnd = addDays(weekStart, 7);
  const weekEntries = (stats?.entries || state.data.entries || []).filter((entry) => {
    if (!entry.ended_at) return false;
    const day = localDateFromIso(entry.started_at);
    return day >= weekStart && day < weekEnd;
  });
  const sessionRows = weekEntries.length
    ? `<div class="session-list">
        ${weekEntries
          .map((entry) => {
            const seconds = (Date.parse(entry.ended_at) - Date.parse(entry.started_at)) / 1000;
            return `<div class="session-row">
              <span>${esc(entry.taskTitle || entry.questTitle || t('common.untitled'))}${entry.kind === 'manual' ? `<span class="session-kind">${esc(t('review.manual'))}</span>` : ''}</span>
              <span class="timeline">${esc(fmtDate(localDateFromIso(entry.started_at), { day: 'numeric', month: 'short' }))} · ${fmtTime(entry.started_at)} – ${fmtTime(entry.ended_at)}</span>
              <span class="mono">${fmtHours(seconds)}</span>
              ${entry.kind === 'manual' ? `<button class="btn btn-ghost btn-sq" type="button" data-action="edit-entry" data-id="${entry.id}" title="${esc(t('common.edit'))}">${ICONS.pencil}</button>` : ''}
            </div>`;
          })
          .join('')}
      </div>`
    : `<div class="task-empty">${esc(t('review.noSessions'))}</div>`;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('review.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('review.title'))}</h1>
        <p class="page-sub">${esc(t('review.subtitle'))}</p>
      </div>
    </section>

    <div class="cal-toolbar">
      <div class="row">
        <button class="btn btn-ghost btn-sq" type="button" data-action="review-prev" title="${esc(t('plan.prev'))}">${ICONS.left}</button>
        <span class="week-label">${esc(t('review.weekOf', { date: fmtDate(weekStart, { day: 'numeric', month: 'short' }) }))}</span>
        <button class="btn btn-ghost btn-sq" type="button" data-action="review-next" title="${esc(t('plan.next'))}">${ICONS.right}</button>
      </div>
      <div class="row wrap">
        ${weekStart !== state.data.weekStart ? `<button class="btn btn-sm" type="button" data-action="review-now">${esc(t('plan.thisWeek'))}</button>` : ''}
        <button class="btn btn-sm" type="button" data-action="new-entry">${ICONS.plus} ${esc(t('review.addSession'))}</button>
      </div>
    </div>

    <div class="stat-row">
      <div class="stat">
        <div class="stat-label">${esc(t('review.hours'))}</div>
        <div class="stat-value">${stats ? stats.totalHours.toFixed(1) : '—'}<small> h</small></div>
        <div class="stat-sub">${esc(t('quests.thisWeek'))}</div>
      </div>
      <div class="stat">
        <div class="stat-label">${esc(t('review.doneTasks'))}</div>
        <div class="stat-value">${stats ? stats.doneTasks : '—'}</div>
        <div class="stat-sub">${esc(t('common.completed'))}</div>
      </div>
      <div class="stat">
        <div class="stat-label">${esc(t('review.sessions'))}</div>
        <div class="stat-value">${stats ? stats.sessions : '—'}</div>
        <div class="stat-sub">${esc(t('focus.title'))}</div>
      </div>
    </div>

    <section class="card heatmap-card">
      <div class="section-title"><span>${esc(t('review.heatmap'))}</span><span>${esc(t('review.heatmapWindow'))}</span></div>
      <div class="heat-grid">
        ${heat
          .map(
            (seconds, hour) => `<div class="heat-col" title="${pad(hour)}:00 · ${fmtHours(seconds)}">
              <span class="heat-bar ${seconds > 0 && hour === peakHour ? 'is-peak' : ''}" style="height:${Math.max(2, (seconds / heatMax) * 100)}%"></span>
              <span class="heat-label">${hour % 3 === 0 ? pad(hour) : ''}</span>
            </div>`
          )
          .join('')}
      </div>
      <p class="muted" style="font-size:12px;margin:10px 0 0">${esc(t('review.heatmapHint', { from: `${pad(peakHour)}:00`, to: `${pad((peakHour + 1) % 24)}:00` }))}</p>
    </section>

    <div class="review-layout">
      <form class="card stack" data-form="review" data-week="${weekStart}">
        <div>
          <label class="field">
            <span>${esc(t('review.wins'))}</span>
            <textarea class="textarea" name="wins" placeholder="${esc(t('review.winsPlaceholder'))}">${esc(review.wins || '')}</textarea>
          </label>
        </div>
        <label class="field">
          <span>${esc(t('review.challenges'))}</span>
          <textarea class="textarea" name="challenges" placeholder="${esc(t('review.challengesPlaceholder'))}">${esc(review.challenges || '')}</textarea>
        </label>
        <label class="field">
          <span>${esc(t('review.next'))}</span>
          <textarea class="textarea" name="nextSteps" placeholder="${esc(t('review.nextPlaceholder'))}">${esc(review.next_steps || '')}</textarea>
        </label>
        <div class="field">
          <span>${esc(t('review.rating'))}</span>
          <div class="rating" data-rating>
            ${[1, 2, 3, 4, 5]
              .map(
                (value) => `<button type="button" class="${rating === value ? 'active' : ''}" data-action="rate" data-value="${value}">${value}</button>`
              )
              .join('')}
          </div>
          <input type="hidden" name="rating" value="${rating || ''}" />
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" type="submit">${esc(t('review.save'))}</button>
        </div>
      </form>

      <div class="stack">
        <section class="card">
          <div class="section-title">
            <span>${esc(t('review.sessions'))}</span>
            <button class="btn btn-ghost btn-sm" type="button" data-action="new-entry">${ICONS.plus} ${esc(t('review.addSession'))}</button>
          </div>
          ${sessionRows}
        </section>
        <section class="card">
          <div class="section-title"><span>${esc(t('review.byQuest'))}</span></div>
          ${bars}
        </section>
        <section class="card tight">
          <div class="stat-label">${esc(t('today.completedTasks'))}</div>
          <div class="stat-value" style="font-size:24px">${stats ? `${stats.doneTasks}` : '—'}</div>
          <div class="stat-sub">${stats ? `${stats.totalHours.toFixed(1)} h ${esc(t('quests.thisWeek')).toLowerCase()}` : ''}</div>
        </section>
      </div>
    </div>`;
}

function openSessionModal(entry = null) {
  const isEdit = Boolean(entry);
  const start = entry ? new Date(entry.started_at) : null;
  const minutes = entry ? Math.max(1, Math.round((Date.parse(entry.ended_at) - Date.parse(entry.started_at)) / 60000)) : 25;
  const tasks = state.data.tasks
    .slice()
    .sort((a, b) => (a.status === b.status ? taskSort(a, b) : a.status === 'open' ? -1 : 1));
  const taskOptions = tasks
    .map(
      (task) => `<option value="${task.id}" ${entry?.task_id === task.id ? 'selected' : ''}>${esc(task.title)}</option>`
    )
    .join('');

  openOverlay(`
    <div class="modal" style="width:min(520px,100%)">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${esc(isEdit ? t('review.editSession') : t('review.addSession'))}</h2>
          <p class="modal-sub">${esc(t('review.addSessionHint'))}</p>
        </div>
        ${closeIconButton()}
      </div>
      <form class="modal-form" data-form="entry-save">
        <input type="hidden" name="id" value="${isEdit ? entry.id : ''}" />
        <label class="field">
          <span>${esc(t('task.title'))}</span>
          <select class="select" name="taskId">
            <option value="">${esc(t('review.noTask'))}</option>
            ${taskOptions}
          </select>
        </label>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.quest'))}</span>
            <select class="select" name="questId">${questOptions(entry?.quest_id || null)}</select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.day'))}</span>
            <input class="input" name="date" type="date" required value="${esc(entry ? localDate(start) : state.data.today)}" />
          </label>
        </div>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('review.startTime'))}</span>
            <input class="input" name="startTime" type="time" required value="${esc(entry ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : '09:00')}" />
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('review.minutes'))}</span>
            <input class="input" name="minutes" type="number" min="1" max="1440" step="1" required value="${minutes}" />
          </label>
        </div>
        <p class="hintline">${esc(t('review.addSessionHint2'))}</p>
        <div class="modal-actions">
          ${isEdit ? `<button class="btn btn-danger" type="button" data-action="delete-entry" data-id="${entry.id}">${esc(t('common.delete'))}</button>` : ''}
          <button class="btn" type="button" data-close="1">${esc(t('common.cancel'))}</button>
          <button class="btn btn-primary" type="submit">${esc(t('common.save'))}</button>
        </div>
      </form>
    </div>`);
}

/* ---------------- Settings ---------------- */

function renderSettings() {
  const settings = state.data.settings;
  const theme = themeSetting();

  const themeCard = (id) => {
    const preview =
      id === 'system'
        ? {
            bg: 'linear-gradient(90deg,#0e100b 50%,#f5f3ea 50%)',
            surface: 'linear-gradient(90deg,#151810 50%,#fffdf6 50%)',
            accent: 'linear-gradient(90deg,#c6f24e 50%,#5f7d12 50%)',
          }
        : THEME_PREVIEWS[id];
    return `<button class="theme-card ${theme === id ? 'active' : ''}" type="button" data-action="set-theme" data-value="${id}">
      <span class="theme-preview" style="background:${preview.bg}">
        <span class="tp-card" style="background:${preview.surface}"></span>
        <span class="tp-accent" style="background:${preview.accent}"></span>
        <span class="tp-accent second" style="background:${preview.accent}"></span>
      </span>
      <span>${esc(t('theme.' + id))}</span>
    </button>`;
  };
  const langButton = (value, label) =>
    `<button type="button" class="${lang() === value ? 'active' : ''}" data-action="set-lang" data-value="${value}">${esc(label)}</button>`;

  return `
    <section class="page-head">
      <div>
        <p class="eyebrow">${esc(t('settings.eyebrow'))}</p>
        <h1 class="page-title">${esc(t('settings.title'))}</h1>
      </div>
    </section>

    <section class="card" style="padding-top:6px;padding-bottom:6px">
      <div class="settings-block">
        <div>
          <h3>${esc(t('settings.appearance'))}</h3>
          <p>${esc(t('settings.theme'))}</p>
        </div>
        <div class="settings-body">
          <div class="field">
            <span>${esc(t('settings.theme'))}</span>
            <div class="theme-grid">
              ${[...THEME_IDS, 'system'].map(themeCard).join('')}
            </div>
          </div>
          <div class="setting-row">
            <span class="muted" style="font-size:13px">${esc(t('settings.language'))}</span>
            <div class="segmented">
              ${langButton('en', 'English')}
              ${langButton('de', 'Deutsch')}
            </div>
          </div>
          <div class="setting-row">
            <span class="muted" style="font-size:13px">${esc(t('today.goal'))}</span>
            <div class="row">
              <input class="input" type="number" min="0" max="16" step="0.5" value="${Number(settings.dailyGoalHours) || 4}" data-setting="dailyGoalHours" style="max-width:100px" />
              <span class="muted" style="font-size:12px">h</span>
            </div>
          </div>
        </div>
      </div>

      <div class="settings-block">
        <div>
          <h3>${esc(t('calendar.manage'))}</h3>
          <p>${esc(t('calendar.hint'))}</p>
        </div>
        <div class="settings-body">
          <div class="settings-sources">
            ${
              (state.data.calendarSources || []).length
                ? state.data.calendarSources
                    .map(
                      (source) => `<span class="source-chip"><span class="dot ${source.color}"></span>${esc(source.name)} · ${esc(t('calendar.eventsCount', { count: source.eventCount }))}</span>`
                    )
                    .join('')
                : `<span class="muted" style="font-size:12.5px">${esc(t('calendar.noSources'))}</span>`
            }
          </div>
          <div class="row wrap">
            <button class="btn" type="button" data-action="calendar-connect">${ICONS.link} ${esc(t('calendar.manage'))}</button>
            ${
              (state.data.calendarSources || []).length
                ? `<button class="btn" type="button" data-action="calendar-sync">${ICONS.refresh} ${esc(t('calendar.syncAll'))}</button>`
                : ''
            }
          </div>
        </div>
      </div>

      <div class="settings-block">
        <div>
          <h3>${esc(t('settings.data'))}</h3>
          <p>${esc(t('settings.dataHint'))}</p>
        </div>
        <div class="settings-body">
          <div>
            <div class="stat-label" style="margin-bottom:6px">${esc(t('settings.dbPath'))}</div>
            <div class="path">${esc(state.meta?.dbPath || '')}</div>
          </div>
          <div class="row wrap">
            <button class="btn" type="button" data-action="export">${ICONS.download} ${esc(t('settings.export'))}</button>
            <button class="btn" type="button" data-action="import">${ICONS.download} ${esc(t('settings.import'))}</button>
            <button class="btn" type="button" data-action="open-folder">${ICONS.folder} ${esc(t('settings.openFolder'))}</button>
          </div>
          <p class="muted" style="font-size:11.5px;margin:0">${esc(t('settings.importHint'))}</p>
          <div class="row">
            <button class="btn btn-danger" type="button" data-action="reset">${esc(t('settings.reset'))}</button>
          </div>
        </div>
      </div>

      <div class="settings-block">
        <div>
          <h3>${esc(t('settings.shortcuts'))}</h3>
          <p>${esc(t('plan.dragHint'))}</p>
        </div>
        <div class="settings-body">
          <dl class="shortcut-table">
            <dt>${esc(t('shortcut.newTask'))}</dt><dd><kbd>N</kbd></dd>
            <dt>${esc(t('shortcut.focus'))}</dt><dd><kbd>F</kbd></dd>
            <dt>${esc(t('shortcut.command'))}</dt><dd><kbd>${modKey()}</kbd><kbd>K</kbd></dd>
            <dt>${esc(t('shortcut.complete'))}</dt><dd><kbd>${modKey()}</kbd><kbd>↵</kbd></dd>
            <dt>${esc(t('shortcut.escape'))}</dt><dd><kbd>Esc</kbd></dd>
          </dl>
        </div>
      </div>

      <div class="settings-block">
        <div>
          <h3>${esc(t('settings.about'))}</h3>
          <p>${esc(t('app.tagline'))}</p>
        </div>
        <div class="settings-body">
          <div class="row wrap">
            <span class="quest-tag"><span class="dot lime"></span><span>${esc(t('settings.offline'))}</span></span>
            <span class="muted" style="font-size:12px">${esc(t('settings.version', { version: state.meta?.version || '1.0.0' }))}</span>
            <span class="muted" style="font-size:12px">CC BY-NC-SA 4.0 · © 2026 Natrium11-sudo</span>
          </div>
          <div class="row">
            <button class="btn btn-sm" type="button" data-action="replay-onboarding">${esc(t('settings.replayOnboarding'))}</button>
          </div>
        </div>
      </div>
    </section>`;
}

/* ---------------- Live ticker ---------------- */

function startTicker() {
  window.setInterval(() => {
    updateLive();
  }, 1000);
}

function updateLive() {
  const running = state.data?.running;
  if (!running) return;
  const elapsed = (Date.now() - Date.parse(running.started_at)) / 1000;

  const timeEl = document.querySelector('[data-live="focus-time"]');
  if (timeEl) timeEl.textContent = fmtClock(elapsed);

  const miniEl = document.querySelector('[data-live="mini-time"]');
  if (miniEl) miniEl.textContent = fmtClock(elapsed);

  const plannedSeconds = (running.planned_minutes || 25) * 60;
  const subEl = document.querySelector('[data-live="focus-sub"]');
  if (subEl) {
    const remaining = plannedSeconds - elapsed;
    subEl.textContent =
      remaining >= 0
        ? `${Math.ceil(remaining / 60)} ${t('focus.min')} ${t('focus.remaining')}`
        : `${Math.ceil(-remaining / 60)} ${t('focus.min')} ${t('focus.over')}`;
  }

  const ring = document.querySelector('.focus-ring');
  if (ring) ring.style.setProperty('--progress', Math.min(1, elapsed / plannedSeconds));

  const dial = document.querySelector('.dial-value');
  if (dial) {
    const circumference = 2 * Math.PI * 146;
    dial.style.strokeDashoffset = String(circumference * (1 - Math.min(1, elapsed / plannedSeconds)));
  }
}

/* ---------------- Overlays ---------------- */

function openOverlay(innerHtml) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="overlay">${innerHtml}</div>`;
  const overlay = root.firstElementChild;
  overlay.addEventListener('mousedown', (event) => {
    if (event.target === overlay) closeModal();
  });
  return overlay;
}

function closeModal() {
  const root = document.getElementById('modal-root');
  const cancel = root.querySelector('[data-cancel]');
  if (cancel) cancel.click();
  root.innerHTML = '';
}

function closeIconButton() {
  return `<button class="btn btn-ghost btn-sq" type="button" data-close="1" aria-label="${esc(t('common.close'))}">${ICONS.close}</button>`;
}

function confirmDialog({ title, message, confirmLabel, danger = true }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="modal" style="width:min(430px,100%)">
        <div class="modal-head">
          <div>
            <h2 class="modal-title">${esc(title)}</h2>
            <p class="modal-sub">${esc(message)}</p>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn" type="button" data-cancel>${esc(t('common.cancel'))}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm>${esc(confirmLabel || t('common.delete'))}</button>
        </div>
      </div>`;
    document.getElementById('modal-root').appendChild(overlay);

    const finish = (value) => {
      overlay.remove();
      resolve(value);
    };
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) finish(false);
    });
    overlay.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
    overlay.querySelector('[data-confirm]').addEventListener('click', () => finish(true));
    overlay.querySelector('[data-confirm]').focus();
  });
}

async function mutate(promise, message) {
  try {
    const snapshot = await promise;
    if (snapshot && Array.isArray(snapshot.quests)) state.data = snapshot;
    if (message) toast(message);
    render();
    return snapshot;
  } catch (error) {
    toast(friendlyError(error), 'error');
    return null;
  }
}

/* ---------------- Task modal ---------------- */

function openTaskModal(task = null, options = {}) {
  const isEdit = Boolean(task);
  const blockerOptions = state.data.tasks
    .filter((item) => item.id !== task?.id && (item.status === 'open' || item.id === task?.blocked_by))
    .sort(taskSort);
  const day = Object.prototype.hasOwnProperty.call(options, 'day')
    ? options.day
    : isEdit
      ? task.scheduled_date || ''
      : state.data.today;

  const overlay = openOverlay(`
    <div class="modal">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${esc(isEdit ? t('common.edit') : t('task.add'))}</h2>
          <p class="modal-sub">${esc(t('task.title'))}</p>
        </div>
        ${closeIconButton()}
      </div>
      <form class="modal-form" data-form="${isEdit ? 'task-edit' : 'task-new'}">
        <input type="hidden" name="id" value="${isEdit ? task.id : ''}" />
        <label class="field">
          <span>${esc(t('task.title'))}</span>
          <input class="input" name="title" type="text" required autocomplete="off" value="${esc(isEdit ? task.title : '')}" placeholder="${esc(t('quests.titleField'))}" />
        </label>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.quest'))}</span>
            <select class="select" name="questId">${questOptions(isEdit ? task.quest_id : null)}</select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.day'))}</span>
            <input class="input" name="scheduledDate" type="date" value="${esc(day || '')}" />
          </label>
          <label class="field" style="width:120px">
            <span>${esc(t('task.time'))}</span>
            <input class="input" name="scheduledTime" type="time" value="${esc(isEdit ? task.scheduled_time || '' : '')}" />
          </label>
        </div>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.priority'))}</span>
            <select class="select" name="priority">
              ${['high', 'normal', 'low']
                .map(
                  (value) => `<option value="${value}" ${((isEdit ? task.priority : 'normal') || 'normal') === value ? 'selected' : ''}>${esc(t('priority.' + value))}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.estimate'))}</span>
            <input class="input" name="estimateMinutes" type="number" min="0" step="5" value="${isEdit && task.estimate_minutes ? task.estimate_minutes : ''}" />
          </label>
        </div>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.recurrence'))}</span>
            <select class="select" name="recurrence">
              ${['none', 'daily', 'weekly', 'monthly']
                .map(
                  (value) => `<option value="${value}" ${((isEdit ? task.recurrence : 'none') || 'none') === value ? 'selected' : ''}>${esc(t('recurrence.' + value))}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.blockedBy'))}</span>
            <select class="select" name="blockedBy">
              <option value="" ${!isEdit || !task.blocked_by ? 'selected' : ''}>${esc(t('task.noBlocker'))}</option>
              ${blockerOptions
                .map(
                  (item) => `<option value="${item.id}" ${isEdit && task.blocked_by === item.id ? 'selected' : ''}>${esc(item.title)}</option>`
                )
                .join('')}
            </select>
          </label>
        </div>
        <label class="field">
          <span>${esc(t('task.notesField'))}</span>
          <textarea class="textarea" name="notes" style="min-height:64px" placeholder="${esc(t('task.notesPlaceholder'))}">${esc(isEdit ? task.notes || '' : '')}</textarea>
        </label>
        <div class="modal-actions">
          ${isEdit ? `<button class="btn btn-danger" type="button" data-action="delete-task" data-id="${task.id}">${esc(t('common.delete'))}</button>` : ''}
          <button class="btn" type="button" data-close="1">${esc(t('common.cancel'))}</button>
          <button class="btn btn-primary" type="submit">${esc(isEdit ? t('common.save') : t('common.add'))}</button>
        </div>
      </form>
    </div>`);

  window.setTimeout(() => overlay.querySelector('input[name="title"]')?.focus(), 10);
}

/* ---------------- Quest modals ---------------- */

function openQuestModal(questId) {
  const quest = state.data.quests.find((item) => item.id === questId);
  if (!quest) return;
  const questTasks = state.data.tasks
    .filter((task) => task.quest_id === questId)
    .sort((a, b) => (a.status === b.status ? taskSort(a, b) : a.status === 'open' ? -1 : 1));
  const questMilestones = state.data.milestones
    .filter((milestone) => milestone.quest_id === questId)
    .sort((a, b) => (a.status === b.status ? a.sort_order - b.sort_order : a.status === 'open' ? -1 : 1));
  const pct = quest.target_hours ? Math.min(100, Math.round((quest.hoursTotal / Number(quest.target_hours)) * 100)) : 0;

  openOverlay(`
    <div class="modal" data-quest-modal="${quest.id}" style="width:min(600px,100%)">
      <div class="modal-head">
        <div>
          <p class="eyebrow" style="margin-bottom:6px">${esc(t('quests.detail'))}</p>
          <h2 class="modal-title">${esc(quest.title)}</h2>
          <p class="modal-sub">${quest.hoursTotal.toFixed(1)} h ${esc(t('quests.total')).toLowerCase()} · ${quest.hoursWeek.toFixed(1)} h ${esc(t('quests.thisWeek')).toLowerCase()}</p>
          ${quest.milestonesTotal ? `<p class="modal-sub" style="margin-top:4px">${esc(t('quests.milestoneProgress', { done: quest.milestonesDone, total: quest.milestonesTotal }))}</p>` : ''}
        </div>
        ${closeIconButton()}
      </div>

      <div class="bar" style="margin-bottom:16px"><div class="bar-fill ${quest.color}" style="width:${pct}%"></div></div>

      <form class="modal-form" data-form="quest-edit">
        <input type="hidden" name="id" value="${quest.id}" />
        <div class="row">
          <label class="field" style="flex:2">
            <span>${esc(t('quests.titleField'))}</span>
            <input class="input" name="title" type="text" required value="${esc(quest.title)}" />
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('quests.color'))}</span>
            <select class="select" name="color">
              ${state.data.questColors
                .map((color) => `<option value="${color}" ${quest.color === color ? 'selected' : ''}>${color}</option>`)
                .join('')}
            </select>
          </label>
        </div>
        <label class="field">
          <span>${esc(t('quests.descriptionField'))}</span>
          <textarea class="textarea" name="description" style="min-height:58px">${esc(quest.description || '')}</textarea>
        </label>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('quests.targetField'))}</span>
            <input class="input" name="targetHours" type="number" min="0" step="0.5" value="${quest.target_hours || ''}" />
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('quests.due'))}</span>
            <input class="input" name="dueDate" type="date" value="${esc(quest.due_date || '')}" />
          </label>
        </div>
        <div class="modal-actions">
          <button class="btn btn-danger" type="button" data-action="quest-delete" data-id="${quest.id}">${esc(t('common.delete'))}</button>
          <button class="btn" type="button" data-action="quest-archive" data-id="${quest.id}" data-status="${quest.status === 'active' ? 'archived' : 'active'}">
            ${esc(quest.status === 'active' ? t('quests.archive') : t('quests.restore'))}
          </button>
          <button class="btn btn-primary" type="submit">${esc(t('common.save'))}</button>
        </div>
      </form>

      <div style="margin-top:22px">
        <div class="section-title"><span>${esc(t('quests.milestones'))}</span><span>${questMilestones.filter((item) => item.status === 'done').length}/${questMilestones.length}</span></div>
        <form class="milestone-form" data-form="milestone-add" data-quest="${quest.id}">
          <input class="input" name="title" type="text" placeholder="${esc(t('quests.milestoneAdd'))}" autocomplete="off" />
          <input class="input" name="dueDate" type="date" aria-label="${esc(t('quests.milestoneDue'))}" />
          <button class="btn btn-primary btn-sm" type="submit">${ICONS.plus}</button>
        </form>
        <div class="milestone-list">
          ${
            questMilestones.length
              ? questMilestones
                  .map(
                    (milestone) => `
              <div class="milestone ${milestone.status === 'done' ? 'done' : ''}">
                <button class="task-check" type="button" data-action="toggle-milestone" data-id="${milestone.id}" aria-label="${esc(t('common.completed'))}">${ICONS.check}</button>
                <div class="milestone-body">
                  <span class="milestone-title">${esc(milestone.title)}</span>
                  ${milestone.due_date ? `<span class="milestone-due">${ICONS.milestone}${esc(fmtDate(milestone.due_date, { day: 'numeric', month: 'short' }))}</span>` : ''}
                </div>
                <button class="btn btn-ghost btn-sq" type="button" data-action="delete-milestone" data-id="${milestone.id}" title="${esc(t('common.delete'))}">${ICONS.trash}</button>
              </div>`
                  )
                  .join('')
              : `<div class="task-empty">${esc(t('quests.milestoneEmpty'))}</div>`
          }
        </div>
      </div>

      <div style="margin-top:22px">
        <div class="section-title"><span>${esc(t('quests.openTasks'))}</span><span>${questTasks.length}</span></div>
        <form class="quick-add" data-form="quest-task" data-quest="${quest.id}" style="margin-bottom:10px">
          <input name="title" type="text" placeholder="${esc(t('quests.addTask'))}" autocomplete="off" />
          <button class="btn btn-primary btn-sm" type="submit">${ICONS.plus}</button>
        </form>
        <div class="task-list">
          ${
            questTasks.length
              ? questTasks
                  .map(
                    (task) => `
              <div class="task ${task.status === 'done' ? 'done' : ''} ${task.blocked ? 'is-blocked' : ''}">
                <button class="task-check" type="button" data-action="toggle-task" data-id="${task.id}">${ICONS.check}</button>
                <div class="task-body">
                  <span class="task-title">${esc(task.title)}</span>
                  <span class="task-meta">${task.scheduled_date ? esc(fmtDate(task.scheduled_date, { day: 'numeric', month: 'short' })) : esc(t('today.inbox'))}${task.estimate_minutes ? ` · ${task.estimate_minutes} ${t('common.minutes')}` : ''}</span>
                </div>
                <button class="btn btn-ghost btn-sq" type="button" data-action="delete-task" data-id="${task.id}">${ICONS.trash}</button>
              </div>`
                  )
                  .join('')
              : `<div class="task-empty">${esc(t('quests.empty'))}</div>`
          }
        </div>
      </div>
    </div>`);
}

function openNewQuestModal() {
  const overlay = openOverlay(`
    <div class="modal">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${esc(t('quests.new'))}</h2>
          <p class="modal-sub">${esc(t('quests.subtitle'))}</p>
        </div>
        ${closeIconButton()}
      </div>
      <form class="modal-form" data-form="quest-new">
        <label class="field">
          <span>${esc(t('quests.titleField'))}</span>
          <input class="input" name="title" type="text" required autocomplete="off" placeholder="${esc(t('quests.titleField'))}" />
        </label>
        <label class="field">
          <span>${esc(t('quests.descriptionField'))}</span>
          <textarea class="textarea" name="description" placeholder="${esc(t('quests.descriptionField'))}"></textarea>
        </label>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('quests.targetField'))}</span>
            <input class="input" name="targetHours" type="number" min="0" step="0.5" placeholder="20" />
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('quests.color'))}</span>
            <select class="select" name="color">
              ${state.data.questColors.map((color) => `<option value="${color}">${color}</option>`).join('')}
            </select>
          </label>
        </div>
        <label class="field">
          <span>${esc(t('quests.due'))} (${esc(t('common.optional'))})</span>
          <input class="input" name="dueDate" type="date" />
        </label>
        <div class="modal-actions">
          <button class="btn" type="button" data-close="1">${esc(t('common.cancel'))}</button>
          <button class="btn btn-primary" type="submit">${esc(t('quests.create'))}</button>
        </div>
      </form>
    </div>`);
  window.setTimeout(() => overlay.querySelector('input[name="title"]')?.focus(), 10);
}

/* ---------------- Calendar modals ---------------- */

function openCalendarModal() {
  const sources = state.data.calendarSources || [];
  const hiddenEvents = (state.data.calendarEvents || [])
    .filter((event) => event.hidden)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const hiddenRows = hiddenEvents
    .map(
      (event) => `
        <div class="source-row">
          <span class="dot ${event.sourceColor || 'sky'}"></span>
          <div class="source-main" style="flex:1">
            <span class="source-name">${esc(event.title || t('calendar.untitled'))}</span>
            <span class="source-meta">${esc(fmtDate(localDateFromIso(event.starts_at), { day: 'numeric', month: 'short' }))}${event.all_day ? '' : ` · ${esc(fmtTime(event.starts_at))}`} · ${esc(eventSourceLabel(event))}</span>
          </div>
          <button class="btn btn-sm" type="button" data-action="unhide-event" data-id="${event.id}">${ICONS.eye} ${esc(t('calendar.showEvent'))}</button>
        </div>`
    )
    .join('');
  const rows = sources.length
    ? sources
        .map(
          (source) => `
        <div class="source-row ${source.hidden ? 'is-hidden' : ''}">
          <span class="dot ${source.color}"></span>
          <div class="source-main">
            <span class="source-name">${esc(source.name)}</span>
            <span class="source-meta">${esc(sourceLabel(source))}${source.kind === 'caldav' && source.username ? ` · ${esc(source.username)}` : ''} · ${esc(t('calendar.eventsCount', { count: source.eventCount }))}${source.push_tasks ? ` · ${esc(t('calendar.twoWay'))}` : ''} · ${esc(syncLabel(source))}</span>
          </div>
          <button class="btn btn-ghost btn-sq source-eye" type="button" data-action="toggle-source" data-id="${source.id}" title="${esc(source.hidden ? t('calendar.showSource') : t('calendar.hideSource'))}">${source.hidden ? ICONS.eyeOff : ICONS.eye}</button>
          ${source.kind === 'caldav' ? `<button class="btn btn-sm ${source.push_tasks ? 'is-active' : ''}" type="button" data-action="toggle-push" data-id="${source.id}" title="${esc(t('calendar.twoWayHint'))}">${esc(t('calendar.pushTasks'))}</button>` : ''}
          <button class="btn btn-ghost btn-sq" type="button" data-action="remove-source" data-id="${source.id}" title="${esc(t('calendar.remove'))}">${ICONS.trash}</button>
        </div>`
        )
        .join('')
    : `<div class="task-empty">${esc(t('calendar.noSources'))}</div>`;

  openOverlay(`
    <div class="modal" style="width:min(600px,100%)">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">${esc(t('calendar.connectTitle'))}</h2>
          <p class="modal-sub">${esc(t('calendar.connectSub'))}</p>
        </div>
        ${closeIconButton()}
      </div>

      <form class="modal-form" data-form="calendar-url">
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('calendar.name'))}</span>
            <input class="input" name="name" type="text" autocomplete="off" placeholder="${esc(t('calendar.namePlaceholder'))}" />
          </label>
          <label class="field" style="flex:1.5">
            <span>${esc(t('calendar.url'))}</span>
            <input class="input" name="url" type="url" required autocomplete="off" placeholder="${esc(t('calendar.urlPlaceholder'))}" />
          </label>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button class="btn btn-primary btn-sm" type="submit">${ICONS.link} ${esc(t('calendar.addUrl'))}</button>
        </div>
      </form>

      <details class="caldav-block">
        <summary>${ICONS.refresh}<span>${esc(t('calendar.caldavTitle'))}</span></summary>
        <p class="hintline">${esc(t('calendar.caldavHint'))}</p>
        <form class="modal-form" data-form="caldav">
          <div class="row">
            <label class="field" style="flex:1">
              <span>${esc(t('calendar.name'))}</span>
              <input class="input" name="name" type="text" autocomplete="off" placeholder="${esc(t('calendar.namePlaceholder'))}" />
            </label>
            <label class="field" style="flex:1.4">
              <span>${esc(t('calendar.caldavUrl'))}</span>
              <input class="input" name="url" type="url" required autocomplete="off" placeholder="https://cloud.example.com/remote.php/dav/calendars/me/work/" />
            </label>
          </div>
          <div class="row">
            <label class="field" style="flex:1">
              <span>${esc(t('calendar.username'))}</span>
              <input class="input" name="username" type="text" required autocomplete="username" />
            </label>
            <label class="field" style="flex:1">
              <span>${esc(t('calendar.password'))}</span>
              <input class="input" name="password" type="password" required autocomplete="current-password" />
            </label>
          </div>
          <label class="checkline">
            <input type="checkbox" name="pushTasks" />
            <span>${esc(t('calendar.pushTasksHint'))}</span>
          </label>
          <div class="row" style="justify-content:flex-end">
            <button class="btn btn-primary btn-sm" type="submit">${ICONS.refresh} ${esc(t('calendar.caldavConnect'))}</button>
          </div>
        </form>
      </details>

      <div class="modal-divider"><span>${esc(t('common.or'))}</span></div>

      <button class="btn" type="button" data-action="import-calendar">${ICONS.calendar} ${esc(t('calendar.importFile'))}</button>

      <div class="section-title" style="margin-top:22px"><span>${esc(t('calendar.sources'))}</span><span>${sources.length}</span></div>
      <div class="source-list">${rows}</div>
      ${
        sources.length
          ? `<div class="row" style="margin-top:12px"><button class="btn btn-sm" type="button" data-action="calendar-sync">${ICONS.refresh} ${esc(t('calendar.syncAll'))}</button></div>`
          : ''
      }

      ${
        hiddenEvents.length
          ? `<div class="section-title" style="margin-top:22px"><span>${esc(t('calendar.hiddenEvents'))}</span><span>${hiddenEvents.length}</span></div>
      <div class="source-list">${hiddenRows}</div>
      <div class="row" style="margin-top:10px"><button class="btn btn-sm" type="button" data-action="unhide-events">${ICONS.eye} ${esc(t('calendar.showAll'))}</button></div>
      <p class="hintline">${esc(t('calendar.hideHint'))}</p>`
          : ''
      }

      <p class="hintline">${esc(t('calendar.connectHint'))}</p>
      <p class="hintline">${esc(t('calendar.networkHint'))}</p>
    </div>`);
}

function openEventModal(eventId) {
  const event = (state.data.calendarEvents || []).find((item) => item.id === eventId);
  if (!event) return;
  const start = new Date(event.starts_at);
  const dateValue = localDate(start);
  const timeValue = event.all_day ? '' : `${pad(start.getHours())}:${pad(start.getMinutes())}`;
  const converted = event.converted_task_id ? findTask(event.converted_task_id) : null;
  const localCopy = !event.source_id;
  const estimate = event.ends_at && !event.all_day ? Math.round((Date.parse(event.ends_at) - Date.parse(event.starts_at)) / 60000) : null;

  const details = `
    <div class="event-details">
      <div class="event-when">${ICONS.clock}<span>${esc(fmtDate(dateValue, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(eventTimeLabel(event))}</span></div>
      ${event.location ? `<div class="event-where">${esc(event.location)}</div>` : ''}
      <p>${esc(event.description || t('event.noDescription'))}</p>
      <div class="row wrap" style="gap:8px">
        <span class="quest-tag"><span class="dot ${event.sourceColor || 'sky'}"></span><span>${esc(eventSourceLabel(event))}</span></span>
        ${event.kind === 'task' ? `<span class="source-chip">${esc(t('calendar.taskFromCalendar'))}</span>` : ''}
        ${localCopy ? `<span class="source-chip">${esc(t('calendar.localCopy'))}</span>` : ''}
      </div>
    </div>`;

  const planned = converted
    ? `<div class="converted-box">
        <div>
          <strong>${esc(t('calendar.converted', { title: converted.title }))}</strong>
          <span>${converted.scheduled_date ? esc(fmtDate(converted.scheduled_date, { day: 'numeric', month: 'long' })) : ''}${converted.scheduled_time ? ` · ${esc(converted.scheduled_time)}` : ''}</span>
        </div>
        <button class="btn btn-sm" type="button" data-action="open-converted-task" data-id="${converted.id}">${esc(t('calendar.openTask'))}</button>
      </div>`
    : `<form class="modal-form" data-form="event-task" data-event="${event.id}">
        <label class="field">
          <span>${esc(t('event.taskTitle'))}</span>
          <input class="input" name="title" type="text" required value="${esc(event.title)}" />
        </label>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.quest'))}</span>
            <select class="select" name="questId">${questOptions(null)}</select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.day'))}</span>
            <input class="input" name="scheduledDate" type="date" value="${esc(dateValue)}" />
          </label>
          <label class="field" style="width:120px">
            <span>${esc(t('task.time'))}</span>
            <input class="input" name="scheduledTime" type="time" value="${esc(timeValue)}" />
          </label>
        </div>
        <div class="row">
          <label class="field" style="flex:1">
            <span>${esc(t('task.priority'))}</span>
            <select class="select" name="priority">
              ${['high', 'normal', 'low']
                .map((value) => `<option value="${value}" ${value === 'normal' ? 'selected' : ''}>${esc(t('priority.' + value))}</option>`)
                .join('')}
            </select>
          </label>
          <label class="field" style="flex:1">
            <span>${esc(t('task.estimate'))}</span>
            <input class="input" name="estimateMinutes" type="number" min="0" step="5" value="${estimate && estimate > 0 ? estimate : ''}" />
          </label>
        </div>
        <p class="hintline">${esc(t('event.planHint'))}</p>
        <div class="modal-actions">
          <button class="btn" type="button" data-close="1">${esc(t('common.cancel'))}</button>
          <button class="btn btn-primary" type="submit">${esc(t('event.plan'))} ${ICONS.arrow}</button>
        </div>
      </form>`;

  openOverlay(`
    <div class="modal" style="width:min(600px,100%)">
      <div class="modal-head">
        <div>
          <p class="eyebrow" style="margin-bottom:6px">${esc(t('event.title'))}</p>
          <h2 class="modal-title">${esc(event.title || t('calendar.untitled'))}</h2>
          <p class="modal-sub">${esc(eventTimeLabel(event))}</p>
        </div>
        ${closeIconButton()}
      </div>
      ${details}
      ${planned}
      <div class="row" style="justify-content:flex-end;margin-top:12px">
        <button class="btn btn-sm btn-ghost" type="button" data-action="hide-event" data-id="${event.id}">${ICONS.eyeOff} ${esc(t('calendar.hideEvent'))}</button>
        ${localCopy ? `<button class="btn btn-sm btn-danger" type="button" data-action="delete-event" data-id="${event.id}">${ICONS.trash} ${esc(t('calendar.deleteCopy'))}</button>` : ''}
      </div>
    </div>`);
}

async function syncCalendars() {
  try {
    const result = await api.syncCalendars();
    if (result?.snapshot) state.data = result.snapshot;
    closeModal();
    render();
    if (result?.errors?.length) toast(`${t('calendar.syncPartial')}: ${result.errors[0].name}`, 'error');
    else if (result?.pushed) toast(t('calendar.syncedPushed', { count: result.pushed }));
    else toast(t('calendar.synced'));
  } catch (error) {
    toast(friendlyError(error), 'error');
  }
}

async function importCalendarFile() {
  try {
    const result = await api.importCalendarFile();
    if (!result || result.canceled) return;
    if (result.snapshot) state.data = result.snapshot;
    closeModal();
    render();
    toast(t('calendar.imported', { count: result.imported }));
  } catch (error) {
    toast(friendlyError(error), 'error');
  }
}

async function importBackup() {
  try {
    const result = await api.importData();
    if (!result || result.canceled) return;
    if (result.snapshot) state.data = result.snapshot;
    const total = Object.values(result.counts || {}).reduce((sum, count) => sum + Number(count || 0), 0);
    render();
    toast(t('settings.imported', { count: total }));
  } catch (error) {
    toast(friendlyError(error), 'error');
  }
}

/* ---------------- Command palette ---------------- */

function paletteItems(query) {
  const q = query.trim().toLowerCase();
  const match = (text) => !q || String(text).toLowerCase().includes(q);
  const items = [];

  const actions = [
    { label: t('palette.newTask'), hint: 'N', run: () => openTaskModal(null, { day: state.data.today }) },
    { label: t('palette.newQuest'), run: openNewQuestModal },
    { label: t('palette.startFocus'), hint: 'F', run: () => navigate('focus') },
    { label: t('calendar.connect'), run: openCalendarModal },
    { label: t('palette.toggleTheme'), run: toggleTheme },
    { label: t('palette.export'), run: exportData },
  ];
  const navigation = ['today', 'quests', 'plan', 'calendar', 'focus', 'review', 'settings'].map((route) => ({
    label: t('nav.' + route),
    hint: '↵',
    run: () => navigate(route),
  }));

  for (const item of actions) if (match(item.label)) items.push({ ...item, group: t('palette.actions') });
  for (const item of navigation) if (match(item.label)) items.push({ ...item, group: t('palette.actions') });

  for (const task of openTasks()) {
    if (!match(task.title)) continue;
    items.push({
      label: task.title,
      hint: task.questTitle || '',
      group: t('palette.tasks'),
      run: () => openTaskModal(task),
    });
  }

  for (const quest of state.data.quests) {
    if (!match(quest.title)) continue;
    items.push({
      label: quest.title,
      hint: `${quest.hoursTotal.toFixed(1)} h`,
      group: t('palette.quests'),
      run: () => openQuestModal(quest.id),
    });
  }

  return items;
}

function openPalette() {
  if (!state.data) return;
  const overlay = openOverlay(`
    <div class="palette">
      <input class="palette-input" type="text" placeholder="${esc(t('palette.placeholder'))}" autocomplete="off" spellcheck="false" />
      <div class="palette-results"></div>
      <div class="row" style="justify-content:flex-end;padding:8px 12px;border-top:1px solid var(--line-soft)">
        <span class="muted" style="font-size:10.5px">↑↓ · ↵ · Esc</span>
      </div>
    </div>`);

  const input = overlay.querySelector('.palette-input');
  const results = overlay.querySelector('.palette-results');
  let items = [];
  let active = 0;

  const paint = () => {
    if (!items.length) {
      results.innerHTML = `<div class="palette-empty">${esc(t('palette.nothing'))}</div>`;
      return;
    }
    let lastGroup = null;
    results.innerHTML = items
      .map((item, index) => {
        const heading = item.group !== lastGroup ? `<div class="palette-group">${esc(item.group)}</div>` : '';
        lastGroup = item.group;
        return `${heading}<button class="palette-item ${index === active ? 'active' : ''}" type="button" data-index="${index}">
          <span>${esc(item.label)}</span>${item.hint ? `<span class="hint">${esc(item.hint)}</span>` : ''}
        </button>`;
      })
      .join('');
  };

  const update = () => {
    items = paletteItems(input.value);
    active = 0;
    paint();
  };

  const run = (index) => {
    const item = items[index];
    if (!item) return;
    closeModal();
    item.run();
  };

  input.addEventListener('input', update);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      active = Math.min(items.length - 1, active + 1);
      paint();
      results.querySelector('.palette-item.active')?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      active = Math.max(0, active - 1);
      paint();
      results.querySelector('.palette-item.active')?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(active);
    }
  });

  results.addEventListener('click', (event) => {
    const button = event.target.closest('.palette-item');
    if (button) run(Number(button.dataset.index));
  });

  update();
  input.focus();
}

/* ---------------- Onboarding ---------------- */

function showOnboarding() {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  document.getElementById('modal-root').appendChild(overlay);

  let step = 0;
  const steps = [
    { art: 'ring', title: t('onboarding.welcomeTitle'), body: t('onboarding.welcomeBody') },
    { art: 'lock', title: t('onboarding.localTitle'), body: t('onboarding.localBody') },
    { art: 'keys', title: t('onboarding.keysTitle'), body: t('onboarding.keysBody') },
  ];

  const art = (kind) => {
    if (kind === 'lock') {
      return `<div class="onboarding-art"><span class="ring" style="right:auto;left:32px;top:14px;width:96px;height:96px"></span><div style="position:absolute;left:64px;top:44px;color:var(--accent)">${ICONS.lock.replace('<svg', '<svg width="34" height="34"')}</div><span class="line"></span></div>`;
    }
    if (kind === 'keys') {
      return `<div class="onboarding-art"><div style="position:absolute;left:26px;top:28px;display:flex;gap:10px"><kbd style="font-size:18px;padding:9px 13px">N</kbd><kbd style="font-size:18px;padding:9px 13px">F</kbd><kbd style="font-size:18px;padding:9px 13px">${modKey()} K</kbd></div><span class="line"></span></div>`;
    }
    return `<div class="onboarding-art"><span class="big">1h</span><span class="ring"></span><span class="line"></span></div>`;
  };

  const finish = async () => {
    overlay.remove();
    try {
      const snapshot = await api.setSettings({ onboarded: true });
      if (snapshot && snapshot.quests) {
        state.data = snapshot;
        render();
      }
    } catch (error) {
      toast(friendlyError(error), 'error');
    }
  };

  const draw = () => {
    const current = steps[step];
    const last = step === steps.length - 1;
    overlay.innerHTML = `
      <div class="modal onboarding" style="width:min(480px,100%)">
        ${art(current.art)}
        <div class="onboarding-body">
          <h2>${esc(current.title)}</h2>
          <p>${esc(current.body)}</p>
        </div>
        <div class="onboarding-steps">
          ${steps.map((_, index) => `<span class="${index <= step ? 'active' : ''}"></span>`).join('')}
        </div>
        <div class="modal-actions" style="justify-content:space-between">
          <button class="btn btn-ghost" type="button" data-ob="skip">${esc(t('onboarding.skip'))}</button>
          <div class="row">
            ${step > 0 ? `<button class="btn" type="button" data-ob="back">${esc(t('common.back'))}</button>` : ''}
            <button class="btn btn-primary" type="button" data-ob="${last ? 'finish' : 'next'}">${esc(last ? t('onboarding.start') : t('common.next'))}</button>
          </div>
        </div>
      </div>`;
  };

  overlay.addEventListener('click', (event) => {
    const button = event.target.closest('[data-ob]');
    if (!button) return;
    const action = button.dataset.ob;
    if (action === 'skip' || action === 'finish') {
      finish();
      return;
    }
    if (action === 'next') step = Math.min(steps.length - 1, step + 1);
    if (action === 'back') step = Math.max(0, step - 1);
    draw();
  });

  draw();
}

/* ---------------- Actions ---------------- */

async function setTheme(value) {
  try {
    state.data = await api.setSettings({ theme: value });
    applyTheme();
    render();
  } catch (error) {
    toast(friendlyError(error), 'error');
  }
}

async function toggleTheme() {
  await setTheme(isLightTheme(activeTheme()) ? 'midnight' : 'paper');
}

async function exportData() {
  try {
    const result = await api.exportData();
    if (result && !result.canceled) {
      toast(t('settings.exported', { path: result.path }));
    }
  } catch (error) {
    toast(friendlyError(error), 'error');
  }
}

async function deleteTask(id) {
  const task = findTask(id);
  if (!task) return;
  const confirmed = await confirmDialog({
    title: t('common.delete'),
    message: `${t('task.deleteConfirm')} “${task.title}”`,
  });
  if (!confirmed) return;
  const questModal = document.querySelector('[data-quest-modal]');
  const questId = questModal?.dataset.questModal;
  const snapshot = await mutate(api.deleteTask(id));
  if (snapshot) {
    closeModal();
    if (questId) openQuestModal(questId);
  }
}

async function deleteQuest(id) {
  const confirmed = await confirmDialog({
    title: t('common.delete'),
    message: t('quests.deleteConfirm'),
  });
  if (!confirmed) return;
  const snapshot = await mutate(api.deleteQuest(id));
  if (snapshot) closeModal();
}

async function stopFocus(complete) {
  const snapshot = await mutate(
    api.stopTimer({ completeTask: Boolean(complete) }),
    complete ? t('task.completedToast') : t('focus.sessionSaved')
  );
  return snapshot;
}

async function startFocus() {
  const picks = focusTasks();
  const candidate =
    picks.find((task) => task.id === state.focusTaskId) || picks.find((task) => !task.blocked) || null;
  if (candidate?.blocked) {
    toast(t('task.blockedToast', { title: candidate.blockedByTitle || '' }), 'error');
    return;
  }
  const taskId = candidate?.id;
  if (!taskId) return;
  const planned = Math.max(1, Math.min(240, Number(state.focusDuration) || 25));
  const snapshot = await mutate(api.startTimer({ taskId, plannedMinutes: planned }), t('focus.sessionStarted'));
  if (snapshot) state.focusTaskId = taskId;
}

function navigate(route) {
  state.route = route;
  if (route === 'plan' && !state.planWeek) state.planWeek = state.data.weekStart;
  if (route === 'review') {
    if (!state.reviewWeek) state.reviewWeek = state.data.weekStart;
    if (!state.weekStats || state.weekStats.weekStart !== state.reviewWeek) loadWeek(state.reviewWeek);
  }
  render();
  document.querySelector('.main')?.scrollTo({ top: 0 });
}

async function loadWeek(weekStart) {
  state.reviewWeek = weekStart;
  state.weekStats = null;
  render();
  try {
    const stats = await api.getWeek(weekStart);
    if (state.reviewWeek !== weekStart) return;
    state.weekStats = stats;
  } catch (error) {
    if (state.reviewWeek === weekStart) toast(friendlyError(error), 'error');
  }
  render();
}

async function moveTask(taskId, day) {
  const targetIds = state.data.tasks
    .filter((task) => task.scheduled_date === day && task.id !== taskId)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((task) => task.id);
  targetIds.push(taskId);
  await mutate(api.reorderTasks(day, targetIds), t('task.scheduled'));
}

function toast(message, type) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const element = document.createElement('div');
  element.className = `toast ${type === 'error' ? 'error' : ''}`;
  element.textContent = message;
  root.appendChild(element);
  window.setTimeout(() => {
    element.style.opacity = '0';
    element.style.transition = 'opacity .2s';
    window.setTimeout(() => element.remove(), 220);
  }, 2800);
}

/* ---------------- Events ---------------- */

document.addEventListener('click', async (event) => {
  const routeButton = event.target.closest('[data-route]');
  if (routeButton && state.data) {
    navigate(routeButton.dataset.route);
    return;
  }

  if (event.target.closest('[data-close]')) {
    closeModal();
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (!actionButton || !state.data) return;
  const action = actionButton.dataset.action;
  const id = actionButton.dataset.id;

  switch (action) {
    case 'toggle-task': {
      const task = findTask(id);
      if (!task) return;
      if (task.blocked && task.status === 'open') {
        toast(t('task.blockedToast', { title: task.blockedByTitle || '' }), 'error');
        return;
      }
      const questModal = document.querySelector('[data-quest-modal]');
      const questId = questModal?.dataset.questModal;
      const nextStatus = task.status === 'done' ? 'open' : 'done';
      const snapshot = await mutate(
        api.updateTask(id, { status: nextStatus }),
        nextStatus === 'done' ? t('task.completedToast') : t('task.reopened')
      );
      if (snapshot && questId) openQuestModal(questId);
      break;
    }
    case 'focus-task':
      state.focusTaskId = id;
      navigate('focus');
      break;
    case 'edit-task': {
      const task = findTask(id);
      if (task) openTaskModal(task);
      break;
    }
    case 'delete-task':
      await deleteTask(id);
      break;
    case 'open-quest':
      openQuestModal(id);
      break;
    case 'toggle-milestone': {
      const milestone = (state.data.milestones || []).find((item) => item.id === id);
      if (!milestone) return;
      const questModal = document.querySelector('[data-quest-modal]');
      const questId = questModal?.dataset.questModal || milestone.quest_id;
      const next = milestone.status === 'done' ? 'open' : 'done';
      const snapshot = await mutate(
        api.updateMilestone(id, { status: next }),
        next === 'done' ? t('quests.milestoneDone') : t('quests.milestoneReopened')
      );
      if (snapshot && questId) openQuestModal(questId);
      break;
    }
    case 'delete-milestone': {
      const confirmed = await confirmDialog({
        title: t('common.delete'),
        message: t('quests.milestoneDeleteConfirm'),
      });
      if (!confirmed) return;
      const milestone = (state.data.milestones || []).find((item) => item.id === id);
      const snapshot = await mutate(api.deleteMilestone(id), t('quests.milestoneDeleted'));
      if (snapshot && milestone) openQuestModal(milestone.quest_id);
      break;
    }
    case 'open-event':
      if (Date.now() < state.suppressClickUntil) return;
      openEventModal(id);
      break;
    case 'delete-event': {
      const confirmed = await confirmDialog({
        title: t('common.delete'),
        message: t('calendar.deleteCopyConfirm'),
      });
      if (!confirmed) return;
      const snapshot = await mutate(api.deleteLocalEvent(id), t('calendar.copyDeleted'));
      if (snapshot) closeModal();
      break;
    }
    case 'toggle-external-events': {
      const next = !externalEventsHidden();
      await mutate(
        api.setSettings({ hideExternalEvents: next }),
        next ? t('calendar.externalHidden') : t('calendar.externalShown')
      );
      break;
    }
    case 'hide-event': {
      const snapshot = await mutate(api.setEventHidden(id, true), t('calendar.eventHidden'));
      if (snapshot) closeModal();
      break;
    }
    case 'unhide-event': {
      const snapshot = await mutate(api.setEventHidden(id, false), t('calendar.eventShown'));
      if (snapshot) openCalendarModal();
      break;
    }
    case 'unhide-events': {
      const snapshot = await mutate(api.showAllCalendarEvents(), t('calendar.eventsShown'));
      if (snapshot) openCalendarModal();
      break;
    }
    case 'open-converted-task': {
      const task = findTask(id);
      if (task) openTaskModal(task);
      break;
    }
    case 'calendar-connect':
      openCalendarModal();
      break;
    case 'calendar-sync':
      await syncCalendars();
      break;
    case 'import-calendar':
      await importCalendarFile();
      break;
    case 'remove-source': {
      const confirmed = await confirmDialog({
        title: t('calendar.remove'),
        message: t('calendar.removeConfirm'),
      });
      if (!confirmed) return;
      const snapshot = await mutate(api.removeCalendar(id), t('calendar.removed'));
      if (snapshot) closeModal();
      break;
    }
    case 'import':
      await importBackup();
      break;
    case 'new-quest':
      openNewQuestModal();
      break;
    case 'open-task':
      if (Date.now() < state.suppressClickUntil) return;
      {
        const task = findTask(id);
        if (task) openTaskModal(task);
      }
      break;
    case 'add-task-day':
      openTaskModal(null, { day: actionButton.dataset.day });
      break;
    case 'schedule-today':
      await mutate(api.updateTask(id, { scheduledDate: state.data.today }), t('task.scheduled'));
      break;
    case 'new-task':
      openTaskModal(null, { day: state.data.today });
      break;
    case 'set-duration':
      state.focusDuration = Number(actionButton.dataset.min) || 25;
      render();
      break;
    case 'pick-task':
      state.focusTaskId = id;
      render();
      break;
    case 'start-focus':
      await startFocus();
      break;
    case 'stop-save':
      await stopFocus(false);
      break;
    case 'stop-complete':
      await stopFocus(true);
      break;
    case 'discard-focus': {
      const confirmed = await confirmDialog({
        title: t('focus.discard'),
        message: t('focus.discardConfirm'),
      });
      if (confirmed) await mutate(api.stopTimer({ discard: true }));
      break;
    }
    case 'rate': {
      const form = actionButton.closest('form');
      const value = Number(actionButton.dataset.value);
      form.querySelector('input[name="rating"]').value = String(value);
      form.querySelectorAll('[data-action="rate"]').forEach((button) => {
        button.classList.toggle('active', Number(button.dataset.value) === value);
      });
      break;
    }
    case 'plan-prev':
      state.planWeek = addDays(state.planWeek || state.data.weekStart, -7);
      render();
      break;
    case 'plan-next':
      state.planWeek = addDays(state.planWeek || state.data.weekStart, 7);
      render();
      break;
    case 'plan-now':
      state.planWeek = state.data.weekStart;
      render();
      break;
    case 'cal-mode': {
      state.calMode = actionButton.dataset.mode === 'week' ? 'week' : 'month';
      const anchor = state.calSelected || state.data.today;
      if (state.calMode === 'week') {
        state.calWeek = startOfWeek(anchor);
      } else {
        const date = parseDateStr(anchor);
        state.calMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      }
      render();
      break;
    }
    case 'cal-prev': {
      if (state.calMode === 'week') {
        state.calWeek = addDays(state.calWeek || startOfWeek(state.calSelected || state.data.today), -7);
        state.calSelected = state.calWeek;
      } else {
        state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() - 1, 1);
      }
      render();
      break;
    }
    case 'cal-next': {
      if (state.calMode === 'week') {
        state.calWeek = addDays(state.calWeek || startOfWeek(state.calSelected || state.data.today), 7);
        state.calSelected = state.calWeek;
      } else {
        state.calMonth = new Date(state.calMonth.getFullYear(), state.calMonth.getMonth() + 1, 1);
      }
      render();
      break;
    }
    case 'cal-today': {
      const now = new Date();
      state.calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      state.calSelected = state.data.today;
      state.calWeek = state.data.weekStart;
      render();
      break;
    }
    case 'cal-select':
      state.calSelected = actionButton.dataset.date;
      if (state.calMode === 'week') state.calWeek = startOfWeek(state.calSelected);
      render();
      break;
    case 'toggle-source': {
      const source = (state.data.calendarSources || []).find((item) => item.id === id);
      if (!source) return;
      const snapshot = await mutate(
        api.setSourceHidden(id, !source.hidden),
        source.hidden ? t('calendar.sourceShown') : t('calendar.sourceHidden')
      );
      if (snapshot && document.querySelector('[data-form="calendar-url"]')) openCalendarModal();
      break;
    }
    case 'toggle-push': {
      const source = (state.data.calendarSources || []).find((item) => item.id === id);
      if (!source) return;
      const enabled = !source.push_tasks;
      const snapshot = await mutate(
        api.setSourcePushTasks(id, enabled),
        enabled ? t('calendar.twoWayOn') : t('calendar.twoWayOff')
      );
      if (snapshot) {
        if (enabled) await syncCalendars();
        else openCalendarModal();
      }
      break;
    }
    case 'new-entry':
      openSessionModal();
      break;
    case 'edit-entry': {
      const entry = (state.data.entries || []).find((item) => item.id === id);
      if (entry) openSessionModal(entry);
      break;
    }
    case 'delete-entry': {
      const confirmed = await confirmDialog({
        title: t('common.delete'),
        message: t('review.deleteSessionConfirm'),
      });
      if (!confirmed) return;
      const snapshot = await mutate(api.deleteEntry(id), t('review.sessionDeleted'));
      if (snapshot) {
        closeModal();
        if (state.route === 'review') loadWeek(state.reviewWeek || state.data.weekStart);
      }
      break;
    }
    case 'review-prev':
      loadWeek(addDays(state.reviewWeek || state.data.weekStart, -7));
      break;
    case 'review-next':
      loadWeek(addDays(state.reviewWeek || state.data.weekStart, 7));
      break;
    case 'review-now':
      loadWeek(state.data.weekStart);
      break;
    case 'set-theme':
      await setTheme(actionButton.dataset.value);
      break;
    case 'set-lang':
      await mutate(api.setSettings({ language: actionButton.dataset.value }));
      break;
    case 'toggle-theme':
      await toggleTheme();
      break;
    case 'export':
      await exportData();
      break;
    case 'open-folder':
      try {
        await api.openDataFolder();
      } catch (error) {
        toast(friendlyError(error), 'error');
      }
      break;
    case 'reset': {
      const confirmed = await confirmDialog({
        title: t('settings.reset'),
        message: t('settings.resetConfirm'),
      });
      if (!confirmed) return;
      await mutate(api.resetData(), t('settings.resetDone'));
      break;
    }
    case 'replay-onboarding':
      showOnboarding();
      break;
    case 'quest-archive': {
      const status = actionButton.dataset.status;
      const snapshot = await mutate(api.updateQuest(id, { status }), t('quests.updated'));
      if (snapshot) openQuestModal(id);
      break;
    }
    case 'quest-delete':
      await deleteQuest(id);
      break;
    case 'open-palette':
      openPalette();
      break;
    default:
      break;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);
  const value = (key) => (data.get(key) || '').toString().trim();
  const number = (key) => (value(key) ? Number(value(key)) : null);
  const kind = form.dataset.form;

  if (kind === 'task-quick') {
    const title = value('title');
    if (!title) return;
    const snapshot = await mutate(
      api.createTask({
        title,
        questId: value('questId') || null,
        scheduledDate: form.dataset.day || state.data.today,
      }),
      t('task.added')
    );
    if (snapshot) {
      form.reset();
      form.querySelector('input[name="title"]')?.focus();
    }
    return;
  }

  if (kind === 'task-new' || kind === 'task-edit') {
    const title = value('title');
    if (!title) {
      form.querySelector('input[name="title"]')?.focus();
      return;
    }
    const scheduledTime = value('scheduledTime') || null;
    let scheduledDate = value('scheduledDate') || null;
    if (scheduledTime && !scheduledDate) scheduledDate = state.data.today;
    const payload = {
      title,
      questId: value('questId') || null,
      scheduledDate,
      scheduledTime,
      priority: value('priority') || 'normal',
      recurrence: value('recurrence') || 'none',
      blockedBy: value('blockedBy') || null,
      notes: value('notes'),
      estimateMinutes: number('estimateMinutes'),
    };
    const snapshot =
      kind === 'task-new'
        ? await mutate(api.createTask(payload), t('task.added'))
        : await mutate(api.updateTask(value('id'), payload), t('quests.updated'));
    if (snapshot) closeModal();
    return;
  }

  if (kind === 'quest-task') {
    const title = value('title');
    if (!title) return;
    const questId = form.dataset.quest;
    const snapshot = await mutate(api.createTask({ title, questId }), t('task.added'));
    if (snapshot) openQuestModal(questId);
    return;
  }

  if (kind === 'milestone-add') {
    const title = value('title');
    if (!title) return;
    const questId = form.dataset.quest;
    const snapshot = await mutate(
      api.createMilestone({ questId, title, dueDate: value('dueDate') || null })
    );
    if (snapshot) openQuestModal(questId);
    return;
  }

  if (kind === 'caldav') {
    const url = value('url');
    const username = value('username');
    const password = (data.get('password') || '').toString();
    if (!url || !username || !password) return;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const result = await api.addCaldavCalendar({
        url,
        name: value('name'),
        username,
        password,
        pushTasks: data.get('pushTasks') === 'on',
      });
      if (result?.snapshot) state.data = result.snapshot;
      toast(t('calendar.caldavAdded', { count: result?.imported || 0 }));
      closeModal();
      render();
    } catch (error) {
      toast(friendlyError(error), 'error');
      button.disabled = false;
    }
    return;
  }

  if (kind === 'calendar-url') {
    const url = value('url');
    if (!url) return;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const result = await api.addCalendarUrl({ url, name: value('name') });
      if (result?.snapshot) state.data = result.snapshot;
      toast(t('calendar.added'));
      closeModal();
      render();
    } catch (error) {
      toast(friendlyError(error), 'error');
      button.disabled = false;
    }
    return;
  }

  if (kind === 'event-task') {
    const eventId = form.dataset.event;
    const title = value('title');
    if (!eventId || !title) return;
    const snapshot = await mutate(
      api.eventToTask(eventId, {
        title,
        questId: value('questId') || null,
        scheduledDate: value('scheduledDate') || null,
        scheduledTime: value('scheduledTime') || null,
        estimateMinutes: number('estimateMinutes'),
        priority: value('priority') || 'normal',
      }),
      t('task.added')
    );
    if (snapshot) closeModal();
    return;
  }

  if (kind === 'quest-new') {
    const title = value('title');
    if (!title) {
      form.querySelector('input[name="title"]')?.focus();
      return;
    }
    const snapshot = await mutate(
      api.createQuest({
        title,
        description: value('description'),
        targetHours: number('targetHours'),
        color: value('color') || 'lime',
        dueDate: value('dueDate') || null,
      }),
      t('quests.created')
    );
    if (snapshot) {
      closeModal();
      navigate('quests');
    }
    return;
  }

  if (kind === 'quest-edit') {
    const snapshot = await mutate(
      api.updateQuest(value('id'), {
        title: value('title'),
        description: value('description'),
        targetHours: number('targetHours'),
        color: value('color') || 'lime',
        dueDate: value('dueDate') || null,
      }),
      t('quests.updated')
    );
    if (snapshot) {
      closeModal();
      render();
    }
    return;
  }

  if (kind === 'entry-save') {
    const entryId = value('id');
    const payload = {
      taskId: value('taskId') || null,
      questId: value('questId') || null,
      date: value('date'),
      startTime: value('startTime'),
      minutes: number('minutes'),
    };
    const snapshot = entryId
      ? await mutate(api.updateEntry(entryId, payload), t('review.sessionSaved'))
      : await mutate(api.createEntry(payload), t('review.sessionSaved'));
    if (snapshot) {
      closeModal();
      if (state.route === 'review') loadWeek(state.reviewWeek || state.data.weekStart);
    }
    return;
  }

  if (kind === 'review') {
    const ratingValue = value('rating');
    await mutate(
      api.saveReview({
        weekStart: form.dataset.week,
        wins: value('wins'),
        challenges: value('challenges'),
        nextSteps: value('nextSteps'),
        rating: ratingValue ? Number(ratingValue) : null,
      }),
      t('review.saved')
    );
    return;
  }
});

document.addEventListener('change', async (event) => {
  const field = event.target.closest('[data-setting]');
  if (!field || !state.data) return;
  const key = field.dataset.setting;
  if (key === 'dailyGoalHours') {
    await mutate(api.setSettings({ dailyGoalHours: Number(field.value) || 0 }));
  }
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'focus-custom') {
    const value = Number(event.target.value);
    if (Number.isFinite(value) && value > 0) state.focusDuration = Math.min(240, value);
  }
});

/* Drag & drop */

function dragPayloadFrom(event) {
  if (state.dragPayload) return state.dragPayload;
  const raw = event.dataTransfer?.getData('text/plain') || '';
  return raw ? { kind: 'task', id: raw } : null;
}

function wantsCopy(event, payload) {
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  // Imported events cannot be moved, so dragging one always creates a copy.
  if (payload.kind === 'event') return !isLocalEvent(findEvent(payload.id));
  return false;
}

async function copyTaskAt(taskId, target = {}) {
  const task = findTask(taskId);
  if (!task) return null;
  const existing = new Set(state.data.tasks.map((item) => item.id));
  const snapshot = await mutate(
    api.createTask({
      title: task.title,
      questId: task.quest_id || null,
      scheduledDate: target.date,
      scheduledTime: target.time !== undefined ? target.time : task.scheduled_time || null,
      priority: task.priority || 'normal',
      recurrence: task.recurrence || 'none',
      blockedBy: task.blocked_by || null,
      notes: task.notes || '',
      estimateMinutes: task.estimate_minutes ?? null,
    }),
    t('calendar.taskCopied')
  );
  return snapshot?.tasks?.find((item) => !existing.has(item.id))?.id || null;
}

async function placeTaskAt(taskId, target = {}, copy = false) {
  if (copy) {
    await copyTaskAt(taskId, target);
    return;
  }
  const patch = { scheduledDate: target.date };
  if (target.time !== undefined) patch.scheduledTime = target.time;
  await mutate(
    api.updateTask(taskId, patch),
    target.time ? t('calendar.movedTo', { time: target.time }) : t('task.scheduled')
  );
}

async function placeEventAt(eventId, target = {}, copy = false) {
  if (copy) {
    await mutate(api.copyEvent(eventId, target), t('calendar.eventCopied'));
    return;
  }
  await mutate(api.moveEvent(eventId, target), t('calendar.eventMoved'));
}

/* Right-click copy: a lifted duplicate follows the pointer until it is dropped. */

const COPY_TRASH_SELECTOR = '[data-copy-trash]';
const COPY_ZONE_SELECTOR = `[data-drop], [data-drop-day], [data-drop-allday], [data-drop-month], ${COPY_TRASH_SELECTOR}`;

function copyZoneAt(x, y) {
  return document.elementFromPoint(x, y)?.closest(COPY_ZONE_SELECTOR) || null;
}

function copyTargetFor(zone, point) {
  if (!zone) return null;
  if (zone.hasAttribute('data-copy-trash')) return { trash: true };
  if (zone.hasAttribute('data-drop-day')) {
    if (!state.weekMeta || state.calMode !== 'week') return { date: zone.dataset.dropDay };
    const rect = zone.getBoundingClientRect();
    const ratio = rect.height ? Math.max(0, Math.min(1, (point.y - rect.top) / rect.height)) : 0;
    const totalMinutes = state.weekMeta.startHour * 60 + ratio * state.weekMeta.hours * 60;
    const snapped = Math.max(0, Math.min(23 * 60 + 45, Math.round(totalMinutes / 15) * 15));
    return { date: zone.dataset.dropDay, time: `${pad(Math.floor(snapped / 60))}:${pad(snapped % 60)}` };
  }
  if (zone.hasAttribute('data-drop-allday')) return { date: zone.dataset.dropAllday, time: null };
  if (zone.hasAttribute('data-drop-month')) return { date: zone.dataset.dropMonth };
  const target = zone.dataset.drop;
  if (target === 'backlog') return { date: null, time: null };
  return target ? { date: target } : null;
}

function startTaskCopy(taskId, sourceEl, point) {
  cancelTaskCopy();
  const task = findTask(taskId);
  if (!task) return;

  const rect = sourceEl.getBoundingClientRect();
  const ghost = sourceEl.cloneNode(true);
  ghost.classList.add('copy-ghost');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('draggable');
  ghost.removeAttribute('data-task');
  ghost.removeAttribute('data-task-id');
  ghost.querySelectorAll('[draggable]').forEach((node) => node.removeAttribute('draggable'));
  ghost.querySelectorAll('[data-action], [data-id], [data-task], [data-task-id]').forEach((node) => {
    node.removeAttribute('data-action');
    node.removeAttribute('data-id');
    node.removeAttribute('data-task');
    node.removeAttribute('data-task-id');
  });
  ghost.style.width = `${Math.round(rect.width)}px`;
  ghost.style.height = `${Math.round(rect.height)}px`;
  ghost.style.left = `${rect.left + rect.width / 2}px`;
  ghost.style.top = `${rect.top + rect.height / 2}px`;
  document.body.appendChild(ghost);

  const hint = document.createElement('div');
  hint.className = 'copy-hint';
  hint.innerHTML = ICONS.arrow;
  const label = document.createElement('span');
  label.textContent = t('copy.hint');
  hint.appendChild(label);
  document.body.appendChild(hint);

  document.querySelectorAll(COPY_TRASH_SELECTOR).forEach((node) => node.remove());
  const trash = document.createElement('div');
  trash.className = 'copy-trash';
  trash.dataset.copyTrash = '';
  trash.setAttribute('aria-hidden', 'true');
  trash.innerHTML = `${ICONS.trash}<span class="copy-trash-label">${esc(t('copy.trashLabel'))}</span>`;
  document.body.appendChild(trash);

  state.copyDrag = { taskId, ghost, hint, trash, target: null };
  document.body.classList.add('copy-mode');

  requestAnimationFrame(() => {
    if (!state.copyDrag) return;
    ghost.classList.add('is-lifted');
    moveCopyGhost(point.x, point.y);
  });
}

function moveCopyGhost(x, y) {
  const ctx = state.copyDrag;
  if (!ctx) return;
  ctx.ghost.style.left = `${x}px`;
  ctx.ghost.style.top = `${y}px`;
  const zone = copyZoneAt(x, y);
  if (zone !== ctx.target) {
    ctx.target?.classList.remove('copy-target');
    ctx.target = zone;
    ctx.target?.classList.add('copy-target');
    ctx.ghost.classList.toggle('is-over-trash', Boolean(zone?.hasAttribute('data-copy-trash')));
  }
}

function fadeGhost(ghost) {
  if (!ghost) return;
  ghost.classList.add('is-cancelled');
  window.setTimeout(() => ghost.remove(), 180);
}

function dismissCopyTrash(trash) {
  if (!trash) return;
  trash.classList.add('is-leaving');
  window.setTimeout(() => trash.remove(), 180);
}

function cancelTaskCopy() {
  const ctx = state.copyDrag;
  if (!ctx) return;
  state.copyDrag = null;
  document.body.classList.remove('copy-mode');
  ctx.hint?.remove();
  ctx.target?.classList.remove('copy-target');
  ctx.ghost.classList.remove('is-over-trash');
  dismissCopyTrash(ctx.trash);
  fadeGhost(ctx.ghost);
}

function flashCopiedTask(taskId) {
  const node = document.querySelector(`[data-task="${taskId}"], [data-task-id="${taskId}"]`);
  if (!node) return;
  node.classList.add('copy-landed');
  node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  window.setTimeout(() => node.classList.remove('copy-landed'), 900);
}

async function finishTaskCopy(zone, point) {
  const ctx = state.copyDrag;
  if (!ctx) return;
  const target = copyTargetFor(zone, point);

  state.copyDrag = null;
  document.body.classList.remove('copy-mode');
  ctx.hint?.remove();
  document.querySelectorAll('.copy-target').forEach((node) => node.classList.remove('copy-target'));
  ctx.ghost.classList.remove('is-over-trash');

  if (!target) {
    dismissCopyTrash(ctx.trash);
    fadeGhost(ctx.ghost);
    return;
  }

  const rect = zone.getBoundingClientRect();
  const ghost = ctx.ghost;

  if (target.trash) {
    ghost.style.width = '52px';
    ghost.style.height = '32px';
    ghost.style.left = `${rect.left + rect.width / 2}px`;
    ghost.style.top = `${rect.top + rect.height / 2}px`;
    ghost.classList.add('is-discarded');
    await new Promise((resolve) => setTimeout(resolve, 240));
    ghost.remove();
    dismissCopyTrash(ctx.trash);
    const task = findTask(ctx.taskId);
    await mutate(api.deleteTask(ctx.taskId), t('copy.deleted', { title: task?.title || '' }));
    return;
  }

  ghost.style.width = `${Math.max(80, Math.min(rect.width - 16, 240))}px`;
  ghost.style.height = '34px';
  ghost.style.left = `${rect.left + rect.width / 2}px`;
  ghost.style.top = `${Math.max(rect.top + 18, Math.min(point.y, rect.bottom - 18))}px`;
  ghost.classList.add('is-landing');
  await new Promise((resolve) => setTimeout(resolve, 190));
  ghost.remove();
  dismissCopyTrash(ctx.trash);

  const createdId = await copyTaskAt(ctx.taskId, target);
  if (createdId) flashCopiedTask(createdId);
}

document.addEventListener('dragstart', (event) => {
  const item = event.target.closest('[draggable="true"]');
  if (!item) return;
  const eventId = item.dataset.eventId;
  const taskId = item.dataset.taskId;
  if (!eventId && !taskId) return;
  state.dragPayload = eventId ? { kind: 'event', id: eventId } : { kind: 'task', id: taskId };
  item.classList.add('dragging');
  event.dataTransfer.effectAllowed = 'copyMove';
  event.dataTransfer.setData('text/plain', state.dragPayload.id);
});

document.addEventListener('dragend', (event) => {
  const item = event.target.closest('[draggable="true"]');
  if (item) item.classList.remove('dragging');
  state.dragPayload = null;
  state.suppressClickUntil = Date.now() + 250;
  document.querySelectorAll('.drag-over').forEach((element) => element.classList.remove('drag-over'));
});

document.addEventListener('dragover', (event) => {
  const zone = event.target.closest('[data-drop], [data-drop-day], [data-drop-month], [data-drop-allday]');
  if (!zone) return;
  const payload = dragPayloadFrom(event);
  if (!payload) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = wantsCopy(event, payload) ? 'copy' : 'move';
  zone.classList.add('drag-over');
});

document.addEventListener('dragleave', (event) => {
  const zone = event.target.closest('[data-drop], [data-drop-day], [data-drop-month], [data-drop-allday]');
  if (!zone) return;
  if (!zone.contains(event.relatedTarget)) zone.classList.remove('drag-over');
});

document.addEventListener('drop', async (event) => {
  const payload = dragPayloadFrom(event);
  if (!payload) return;
  const copy = wantsCopy(event, payload);

  const weekDay = event.target.closest('[data-drop-day]');
  if (weekDay && state.weekMeta && state.calMode === 'week') {
    event.preventDefault();
    weekDay.classList.remove('drag-over');
    const rect = weekDay.getBoundingClientRect();
    const ratio = rect.height ? Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) : 0;
    const totalMinutes = state.weekMeta.startHour * 60 + ratio * state.weekMeta.hours * 60;
    const snapped = Math.max(0, Math.min(23 * 60 + 45, Math.round(totalMinutes / 15) * 15));
    const time = `${pad(Math.floor(snapped / 60))}:${pad(snapped % 60)}`;
    state.suppressClickUntil = Date.now() + 250;
    if (payload.kind === 'event') {
      await placeEventAt(payload.id, { date: weekDay.dataset.dropDay, time, allDay: false }, copy);
    } else {
      await placeTaskAt(payload.id, { date: weekDay.dataset.dropDay, time }, copy);
    }
    return;
  }

  const allDay = event.target.closest('[data-drop-allday]');
  if (allDay) {
    event.preventDefault();
    allDay.classList.remove('drag-over');
    state.suppressClickUntil = Date.now() + 250;
    if (payload.kind === 'event') {
      await placeEventAt(payload.id, { date: allDay.dataset.dropAllday, allDay: true }, copy);
    } else {
      await placeTaskAt(payload.id, { date: allDay.dataset.dropAllday, time: null }, copy);
    }
    return;
  }

  const monthDay = event.target.closest('[data-drop-month]');
  if (monthDay) {
    event.preventDefault();
    monthDay.classList.remove('drag-over');
    state.suppressClickUntil = Date.now() + 250;
    const date = monthDay.dataset.dropMonth;
    if (payload.kind === 'event') {
      const source = findEvent(payload.id);
      if (!source) return;
      const target = source.all_day
        ? { date, allDay: true }
        : { date, time: localTime(new Date(source.starts_at)), allDay: false };
      await placeEventAt(payload.id, target, copy);
    } else {
      await placeTaskAt(payload.id, { date }, copy);
    }
    return;
  }

  const zone = event.target.closest('[data-drop]');
  if (!zone || payload.kind !== 'task') return;
  event.preventDefault();
  zone.classList.remove('drag-over');
  const target = zone.dataset.drop;
  state.suppressClickUntil = Date.now() + 250;
  if (target === 'backlog') {
    if (copy) await copyTaskAt(payload.id, { date: null, time: null });
    else await mutate(api.updateTask(payload.id, { scheduledDate: null }));
  } else if (target) {
    if (copy) await copyTaskAt(payload.id, { date: target });
    else await moveTask(payload.id, target);
  }
});

/* Right-click copy interaction */

document.addEventListener('contextmenu', (event) => {
  const item = event.target.closest('[data-task-id], [data-task]');
  if (!item || !state.data) return;
  const taskId = item.dataset.taskId || item.dataset.task;
  if (!findTask(taskId)) return;
  event.preventDefault();
  if (state.copyDrag) {
    cancelTaskCopy();
    return;
  }
  startTaskCopy(taskId, item, { x: event.clientX, y: event.clientY });
  if (state.route !== 'plan' && state.route !== 'calendar') toast(t('copy.switchView'));
});

document.addEventListener('pointermove', (event) => {
  if (state.copyDrag) moveCopyGhost(event.clientX, event.clientY);
});

document.addEventListener(
  'click',
  (event) => {
    if (!state.copyDrag) return;
    if (event.target.closest('[data-route], #new-task-btn, #settings-btn, #cmd-hint, #theme-toggle')) return;
    event.preventDefault();
    event.stopPropagation();
    const zone = event.target.closest(COPY_ZONE_SELECTOR) || copyZoneAt(event.clientX, event.clientY);
    finishTaskCopy(zone, { x: event.clientX, y: event.clientY });
  },
  true
);

/* Keyboard */

document.addEventListener('keydown', (event) => {
  const mod = event.metaKey || event.ctrlKey;

  if (mod && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openPalette();
    return;
  }

  if (event.key === 'Escape') {
    if (state.copyDrag) {
      event.preventDefault();
      cancelTaskCopy();
      return;
    }
    closeModal();
    return;
  }

  if (event.key === 'Enter' && document.activeElement?.classList?.contains('cal-cell')) {
    event.preventDefault();
    document.activeElement.click();
    return;
  }

  if (mod && event.key === 'Enter' && state.route === 'focus' && state.data?.running) {
    event.preventDefault();
    stopFocus(true);
    return;
  }

  const active = document.activeElement;
  const typing = active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable);
  if (typing || event.altKey) return;

  if (!mod && event.key.toLowerCase() === 'n') {
    event.preventDefault();
    openTaskModal(null, { day: state.data.today });
  }

  if (!mod && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    navigate('focus');
  }
});

document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
document.getElementById('settings-btn').addEventListener('click', () => {
  if (state.data) navigate('settings');
});
document.getElementById('new-task-btn').addEventListener('click', () => {
  if (state.data) openTaskModal(null, { day: state.data.today });
});
document.getElementById('cmd-hint').addEventListener('click', openPalette);

boot();
