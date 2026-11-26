'use strict';

/* Minimal CalDAV client for two-way calendar sync.
   - Pulls VEVENTs with a calendar-query REPORT.
   - Pushes scheduled Horvian tasks as VEVENTs with a stable UID.
   - Uses ETags for conditional writes; on a 412 the remote ETag is fetched once
     and the local version wins, so sync never silently drops a local change.
   No dependencies, no discovery: the source URL must point at a calendar collection. */

const { parseIcs } = require('./ics');

const MAX_BYTES = 8 * 1024 * 1024;
const PUSH_UID_PREFIX = 'horvian-task-';
const REQUEST_TIMEOUT_MS = 20000;

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function icsEscape(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function normalizeBaseUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch {
    throw new Error('Invalid CalDAV link');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http and https CalDAV links are supported');
  }
  return url;
}

function basicAuth(username, password) {
  return `Basic ${Buffer.from(`${username || ''}:${password || ''}`, 'utf8').toString('base64')}`;
}

async function davRequest({ url, username, password }, method, body, extraHeaders = {}) {
  const parsed = normalizeBaseUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(parsed.toString(), {
      method,
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        Authorization: basicAuth(username, password),
        Accept: 'application/xml, text/calendar, */*;q=0.5',
        ...extraHeaders,
      },
      body,
    });
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) throw new Error('CalDAV response is too large');
    return { status: response.status, ok: response.ok, headers: response.headers, text, url: parsed.toString() };
  } finally {
    clearTimeout(timer);
  }
}

function parseMultiStatus(xml, baseUrl) {
  const responses = [];
  const blockRe = /<(?:[\w.-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?response>/gi;
  let match;
  while ((match = blockRe.exec(String(xml || '')))) {
    const block = match[1];
    const hrefMatch = /<(?:[\w.-]+:)?href\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?href>/i.exec(block);
    if (!hrefMatch) continue;
    let href = decodeXml(hrefMatch[1]).trim();
    try {
      href = new URL(href, baseUrl).toString();
    } catch {
      continue;
    }
    const etagMatch = /<(?:[\w.-]+:)?getetag\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?getetag>/i.exec(block);
    const dataMatch = /<(?:[\w.-]+:)?calendar-data\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?calendar-data>/i.exec(block);
    const data = dataMatch ? decodeXml(dataMatch[1]).trim() : '';
    if (!data) continue;
    responses.push({ href, etag: etagMatch ? decodeXml(etagMatch[1]).trim() : null, data });
  }
  return responses;
}

function calendarQueryBody(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (date) =>
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(
      date.getUTCMinutes()
    )}${pad(date.getUTCSeconds())}Z`;
  const start = new Date(now.getTime() - 365 * 86400000);
  const end = new Date(now.getTime() + 730 * 86400000);
  return `<?xml version="1.0" encoding="utf-8" ?>
<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop><D:getetag/><C:calendar-data/></D:prop>
  <C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT">
    <C:time-range start="${stamp(start)}" end="${stamp(end)}"/>
  </C:comp-filter></C:comp-filter></C:filter>
</C:calendar-query>`;
}

async function pullCalDav(source, password, now = new Date()) {
  const url = String(source?.url || '');
  const result = await davRequest(
    { url, username: source?.username, password },
    'REPORT',
    calendarQueryBody(now),
    { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' }
  );
  if (result.status === 401 || result.status === 403) throw new Error('CalDAV login was rejected');
  if (result.status !== 207 && !result.ok) throw new Error(`CalDAV server answered ${result.status}`);
  const entries = parseMultiStatus(result.text, url);
  const events = [];
  for (const entry of entries) {
    const parsed = parseIcs(entry.data, now);
    for (const event of parsed.events) {
      if (String(event.uid || '').startsWith(PUSH_UID_PREFIX)) continue;
      events.push({ ...event, etag: entry.etag, remoteHref: entry.href });
    }
  }
  return events;
}

function stampUtc(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function taskEventIcs(task) {
  if (!task?.scheduled_date || !task?.scheduled_time) return null;
  const [y, m, d] = task.scheduled_date.split('-').map(Number);
  const [hours, minutes] = task.scheduled_time.split(':').map(Number);
  if (!y || !m || !d || !Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  const start = new Date(y, m - 1, d, hours, minutes, 0, 0);
  const duration = Number(task.estimate_minutes) > 0 ? Number(task.estimate_minutes) : 30;
  const end = new Date(start.getTime() + Math.max(5, Math.min(duration, 24 * 60)) * 60000);
  const uid = `${PUSH_UID_PREFIX}${task.id}`;
  const description = [task.notes || '', 'Scheduled with Horvian'].filter(Boolean).join('\n\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Horvian//Local first tasks//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stampUtc(new Date())}`,
    `DTSTART:${stampUtc(start)}`,
    `DTEND:${stampUtc(end)}`,
    `SUMMARY:${icsEscape(task.title)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    `X-HORVIAN-TASK:${task.id}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function eventHref(source, task) {
  const base = String(source.url || '').replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(`${PUSH_UID_PREFIX}${task.id}`)}.ics`;
}

async function fetchEtag(source, password, href) {
  const response = await davRequest({ url: href, username: source.username, password }, 'GET');
  if (response.status === 404) return { missing: true, etag: null };
  if (!response.ok) throw new Error(`CalDAV server answered ${response.status}`);
  return { missing: false, etag: response.headers.get('etag') };
}

async function putTaskEvent(source, password, task, link = null) {
  const body = taskEventIcs(task);
  if (!body) return null;
  const href = link?.href || eventHref(source, task);
  const headers = {
    'Content-Type': 'text/calendar; charset=utf-8',
    'If-None-Match': '*',
  };
  if (link?.etag) {
    delete headers['If-None-Match'];
    headers['If-Match'] = link.etag;
  }

  const send = () => davRequest({ url: href, username: source.username, password }, 'PUT', body, headers);
  let response = await send();

  if (response.status === 412) {
    // Remote changed since the last sync: refresh the ETag, then keep the local
    // version as the source of truth and retry once.
    const remote = await fetchEtag(source, password, href);
    if (remote.missing) {
      delete headers['If-Match'];
      headers['If-None-Match'] = '*';
    } else if (remote.etag) {
      headers['If-Match'] = remote.etag;
    }
    response = await send();
  }

  if (response.status === 401 || response.status === 403) throw new Error('CalDAV write was rejected');
  if (!response.ok) throw new Error(`CalDAV write failed (${response.status})`);
  return { href, etag: response.headers.get('etag') || link?.etag || null };
}

async function deleteTaskEvent(source, password, link) {
  if (!link?.href) return;
  const headers = link.etag ? { 'If-Match': link.etag } : {};
  let response = await davRequest({ url: link.href, username: source.username, password }, 'DELETE', null, headers);
  if (response.status === 412) {
    const remote = await fetchEtag(source, password, link.href);
    if (remote.missing) return;
    if (remote.etag) {
      response = await davRequest(
        { url: link.href, username: source.username, password },
        'DELETE',
        null,
        { 'If-Match': remote.etag }
      );
    }
  }
  if (response.status === 404) return;
  if (response.status === 401 || response.status === 403) throw new Error('CalDAV delete was rejected');
  if (!response.ok) throw new Error(`CalDAV delete failed (${response.status})`);
}

module.exports = {
  PUSH_UID_PREFIX,
  pullCalDav,
  putTaskEvent,
  deleteTaskEvent,
  taskEventIcs,
  parseMultiStatus,
};
