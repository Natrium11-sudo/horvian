'use strict';

/* Minimal iCalendar (RFC 5545) reader for local calendar imports.
   Supports VEVENT and VTODO, all-day and timed dates, DURATION and simple
   RRULEs (DAILY / WEEKLY with BYDAY / MONTHLY / YEARLY). No network, no deps. */

const DAY_MS = 86400000;
const PAST_DAYS = 120;
const FUTURE_DAYS = 730;
const MAX_INSTANCES = 600;

function unfold(text) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');
  const out = [];
  for (const line of lines) {
    if (/^[ \t]/.test(line) && out.length) out[out.length - 1] += line.slice(1);
    else out.push(line);
  }
  return out;
}

function parseProperty(line) {
  const index = line.indexOf(':');
  if (index < 0) return null;
  const head = line.slice(0, index);
  const value = line.slice(index + 1);
  const parts = head.split(';');
  const name = (parts[0] || '').trim().toUpperCase();
  if (!name) return null;
  const params = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    params[part.slice(0, eq).trim().toUpperCase()] = part
      .slice(eq + 1)
      .trim()
      .replace(/^"|"$/g, '');
  }
  return { name, params, value };
}

function unescapeText(value) {
  return String(value || '')
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function parseDateValue(prop) {
  if (!prop) return null;
  const raw = String(prop.value || '').trim();
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(raw);
  if (!match) return null;
  const [, year, month, day, hour, minute, second, utc] = match;
  const allDay = prop.params.VALUE === 'DATE' || hour === undefined;
  const date = utc
    ? new Date(Date.UTC(+year, +month - 1, +day, +(hour || 0), +(minute || 0), +(second || 0)))
    : new Date(+year, +month - 1, +day, +(hour || 0), +(minute || 0), +(second || 0));
  if (Number.isNaN(date.getTime())) return null;
  return { date, allDay };
}

function parseDuration(value) {
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(String(value || '').trim());
  if (!match) return 0;
  return (
    (((+(match[1] || 0) * 7 + +(match[2] || 0)) * 24 + +(match[3] || 0)) * 3600 +
      +(match[4] || 0) * 60 +
      +(match[5] || 0)) *
    1000
  );
}

function parseRule(value) {
  const rule = {};
  for (const part of String(value || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    rule[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim().toUpperCase();
  }
  return rule;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfLocalWeek(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function expandRecurrence(start, rule, now) {
  if (!rule || !rule.FREQ) return [start];
  const freq = rule.FREQ;
  const interval = Math.max(1, parseInt(rule.INTERVAL || '1', 10) || 1);
  const count = rule.COUNT ? Math.max(0, parseInt(rule.COUNT, 10) || 0) : 0;
  const until = rule.UNTIL ? parseDateValue({ params: {}, value: rule.UNTIL })?.date || null : null;
  const windowStart = now.getTime() - PAST_DAYS * DAY_MS;
  const windowEnd = now.getTime() + FUTURE_DAYS * DAY_MS;
  const out = [];

  if (freq === 'WEEKLY' && rule.BYDAY) {
    const codes = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
    const days = rule.BYDAY.split(',')
      .map((token) => codes[token.slice(-2)])
      .filter((value) => value !== undefined);
    if (!days.length) return [start];
    const weekOrigin = startOfLocalWeek(start);
    const cursorStart = new Date(start);
    cursorStart.setHours(0, 0, 0, 0);
    let cursor = cursorStart;
    let matched = 0;
    for (let guard = 0; guard < 3000; guard += 1) {
      if (cursor.getTime() > windowEnd) break;
      if (until && cursor > until) break;
      const weekDiff = Math.round((startOfLocalWeek(cursor).getTime() - weekOrigin.getTime()) / (7 * DAY_MS));
      if (weekDiff % interval === 0 && days.includes(cursor.getDay())) {
        matched += 1;
        if (count && matched > count) break;
        if (cursor.getTime() >= windowStart) out.push(new Date(cursor));
        if (count && matched === count) break;
      }
      cursor = addDays(cursor, 1);
    }
    return out.length ? out : [start];
  }

  let cursor = new Date(start);
  let index = 0;
  for (let guard = 0; guard < 3000; guard += 1) {
    if (cursor.getTime() > windowEnd) break;
    if (until && cursor > until) break;
    if (count && index >= count) break;
    if (cursor.getTime() >= windowStart) out.push(new Date(cursor));
    index += 1;
    if (freq === 'DAILY') {
      cursor = addDays(cursor, interval);
    } else if (freq === 'WEEKLY') {
      cursor = addDays(cursor, 7 * interval);
    } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
      const day = cursor.getDate();
      const next = new Date(cursor);
      next.setDate(1);
      if (freq === 'MONTHLY') next.setMonth(next.getMonth() + interval);
      else next.setFullYear(next.getFullYear() + interval);
      const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
      next.setDate(Math.min(day, lastDay));
      cursor = next;
    } else {
      break;
    }
  }
  return out.length ? out : [start];
}

function buildComponent(component, now) {
  const get = (name) => component.props.find((prop) => prop.name === name);
  const title =
    unescapeText(get('SUMMARY')?.value || '').trim() ||
    (component.type === 'task' ? 'Untitled task' : 'Untitled event');
  const description = unescapeText(get('DESCRIPTION')?.value || '').trim();
  const location = unescapeText(get('LOCATION')?.value || '').trim();
  const startProp = get('DTSTART') || (component.type === 'task' ? get('DUE') : null);
  const start = parseDateValue(startProp);
  if (!start) return [];

  const endProp = parseDateValue(get('DTEND')) || (component.type === 'task' ? parseDateValue(get('DUE')) : null);
  const duration = get('DURATION') ? parseDuration(get('DURATION').value) : 0;
  const baseEnd = endProp ? endProp.date : duration ? new Date(start.date.getTime() + duration) : null;
  const uid =
    (get('UID')?.value || '').trim() ||
    `${title}-${start.date.toISOString()}`;
  const rule = get('RRULE') ? parseRule(get('RRULE').value) : null;
  const dates = (rule ? expandRecurrence(start.date, rule, now) : [start.date]).slice(0, MAX_INSTANCES);

  return dates.map((date) => {
    const startsAt = date.toISOString();
    return {
      kind: component.type,
      uid,
      occurrenceKey: `${uid}@${startsAt}`,
      title,
      description,
      location,
      startsAt,
      endsAt: baseEnd
        ? new Date(date.getTime() + (baseEnd.getTime() - start.date.getTime())).toISOString()
        : null,
      allDay: start.allDay,
    };
  });
}

function parseIcs(text, now = new Date()) {
  const lines = unfold(text);
  const events = [];
  let calendarName = '';
  let current = null;
  let skipDepth = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    if (/^BEGIN:/i.test(line)) {
      const name = line.slice(6).trim().toUpperCase();
      if (skipDepth > 0 || name === 'VALARM') {
        skipDepth += 1;
        continue;
      }
      if (name === 'VEVENT' || name === 'VTODO') {
        current = { type: name === 'VEVENT' ? 'event' : 'task', props: [] };
      }
      continue;
    }

    if (/^END:/i.test(line)) {
      const name = line.slice(4).trim().toUpperCase();
      if (skipDepth > 0) {
        skipDepth -= 1;
        continue;
      }
      if ((name === 'VEVENT' || name === 'VTODO') && current) {
        events.push(...buildComponent(current, now));
        current = null;
      }
      continue;
    }

    if (skipDepth > 0) continue;
    const prop = parseProperty(line);
    if (!prop) continue;
    if (!current) {
      if (prop.name === 'X-WR-CALNAME' && !calendarName) calendarName = unescapeText(prop.value).trim();
      continue;
    }
    current.props.push(prop);
  }

  return { calendarName, events: events.slice(0, 5000) };
}

module.exports = { parseIcs, parseDateValue, parseDuration };
