// Connecting to the published Google Sheet (SPEC 5): link handling, CSV fetching with the
// known tab gids and a discovery fallback, polling, and turning both tabs into one model.

import { SOURCES, TAB_GIDS, TIMINGS } from './config.js';
import { parseCsv } from './csv.js';
import { parseBooks, isBooksHeader } from './books.js';
import { parseSettings, isSettingsSheet } from './settings.js';
import { toCards } from './flags.js';

/**
 * Reads a pasted link. Returns { ok: true, key } or { ok: false, reason }.
 * reason: 'empty' | 'editLink' | 'notALink'. STRINGS.sheet has the matching messages.
 */
export function extractKey(link) {
  const text = String(link ?? '').trim();
  if (!text) return { ok: false, reason: 'empty' };
  const pub = text.match(/\/spreadsheets\/d\/e\/([A-Za-z0-9_-]+)/);
  if (pub) return { ok: true, key: pub[1] };
  if (/\/spreadsheets\/d\/[A-Za-z0-9_-]+/.test(text)) return { ok: false, reason: 'editLink' };
  return { ok: false, reason: 'notALink' };
}

// Google caches published CSVs; a changing parameter asks for a fresh copy.
export const csvUrl = (key, gid, now = Date.now()) => `${SOURCES.sheetCsv(key, gid)}&t=${now}`;

// Every tab gid mentioned in the pubhtml page, in order, without repeats.
export function parseDiscoveredGids(html) {
  const found = [];
  const patterns = [/gid(?:=|:|\\x3d|\\u003d)\s*"?(\d+)/g, /switchToSheet\('(\d+)'\)/g, /sheet-button-(\d+)/g];
  for (const re of patterns) {
    for (const m of String(html).matchAll(re)) if (!found.includes(m[1])) found.push(m[1]);
  }
  return found;
}

export class SheetError extends Error {
  constructor(code, message) {
    super(message ?? code);
    this.name = 'SheetError';
    this.code = code; // 'network' | 'notPublished' | 'tabsNotFound'
  }
}

async function getText(url, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, { cache: 'no-store' });
  } catch (err) {
    throw new SheetError('network', err.message);
  }
  if (!res.ok) throw new SheetError('notPublished', `HTTP ${res.status}`);
  return res.text();
}

// An unpublished or private sheet answers with a sign-in page, not CSV.
const looksLikeHtml = (text) => /^\s*<(!doctype|html)/i.test(text);

async function tryTab(key, gid, test, fetchImpl, now) {
  try {
    const text = await getText(csvUrl(key, gid, now), fetchImpl);
    if (looksLikeHtml(text)) return null;
    const rows = parseCsv(text);
    return test(rows) ? rows : null;
  } catch (err) {
    if (err.code === 'network') throw err;
    return null;
  }
}

/**
 * Fetches the Books and Settings tabs. Tries the known (or last working) gids first, then
 * discovers gids from pubhtml and recognises each tab by its content, not its name.
 * Returns { booksRows, settingsRows, gids, discovered }.
 */
export async function fetchTabs(key, { fetchImpl = fetch, gids = TAB_GIDS, now = Date.now() } = {}) {
  const isBooks = (rows) => rows.length > 0 && isBooksHeader(rows[0]);
  let booksRows = await tryTab(key, gids.books, isBooks, fetchImpl, now);
  let settingsRows = await tryTab(key, gids.settings, isSettingsSheet, fetchImpl, now);
  const found = { books: gids.books, settings: gids.settings };
  if (booksRows && settingsRows) return { booksRows, settingsRows, gids: found, discovered: false };

  let html;
  try {
    html = await getText(`${SOURCES.sheetPubHtml(key)}?t=${now}`, fetchImpl);
  } catch (err) {
    throw err.code === 'network' ? err : new SheetError('notPublished', err.message);
  }
  for (const gid of parseDiscoveredGids(html)) {
    if (booksRows && settingsRows) break;
    if (!booksRows && gid !== found.settings) {
      const rows = await tryTab(key, gid, isBooks, fetchImpl, now);
      if (rows) { booksRows = rows; found.books = gid; continue; }
    }
    if (!settingsRows && gid !== found.books) {
      const rows = await tryTab(key, gid, isSettingsSheet, fetchImpl, now);
      if (rows) { settingsRows = rows; found.settings = gid; }
    }
  }
  if (!booksRows || !settingsRows) throw new SheetError('tabsNotFound');
  return { booksRows, settingsRows, gids: found, discovered: true };
}

// Both tabs -> everything the kiosk needs from the sheet.
export function readSheet(booksRows, settingsRows) {
  const books = parseBooks(booksRows);
  const settings = parseSettings(settingsRows);
  const issues = [...books.issues, ...settings.issues];
  return {
    entries: books.entries,
    books: books.books,
    settings: settings.settings,
    settingCells: settings.cells,
    themes: settings.themes,
    issues,
    cards: toCards(issues),
  };
}

// ?demo=1: the sample tabs in /demo, shaped exactly like Google's CSV output.
export async function loadDemoTabs({ fetchImpl = fetch, base = './demo/', settingsFile = 'settings.csv' } = {}) {
  const [books, settings] = await Promise.all([
    getText(`${base}books.csv`, fetchImpl),
    getText(`${base}${settingsFile}`, fetchImpl),
  ]);
  return { booksRows: parseCsv(books), settingsRows: parseCsv(settings), gids: null, discovered: false };
}

/**
 * Keeps the sheet data fresh: loads now, then every 5 minutes, and on Refresh Now.
 * load: async () => { booksRows, settingsRows, ... }. After a good sync, a failed one keeps
 * the last data and only records the error, so students never see it (SPEC 5.2).
 */
export function createSheetSync({ load, onUpdate = () => {}, onError = () => {}, intervalMs = TIMINGS.sheetPollMs, clock = Date }) {
  const state = { data: null, lastSyncedAt: null, lastAttemptAt: null, lastError: null, syncing: false };
  let timer = null;
  let running = null;

  async function syncOnce() {
    if (running) return running; // never stack fetches if one is slow
    state.syncing = true;
    state.lastAttemptAt = clock.now();
    running = (async () => {
      try {
        const tabs = await load();
        state.data = { ...readSheet(tabs.booksRows, tabs.settingsRows), gids: tabs.gids, discovered: tabs.discovered };
        state.lastSyncedAt = clock.now();
        state.lastError = null;
        onUpdate(state.data, state);
      } catch (err) {
        state.lastError = err;
        onError(err, state);
      } finally {
        state.syncing = false;
        running = null;
      }
    })();
    return running;
  }

  return {
    state,
    start() {
      if (!timer) timer = setInterval(syncOnce, intervalMs);
      return syncOnce();
    },
    refreshNow: syncOnce,
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
}

// Live loader that remembers gids found by discovery, so later polls go straight to them.
export function liveLoader(key, { fetchImpl } = {}) {
  let gids = TAB_GIDS;
  return async () => {
    const tabs = await fetchTabs(key, { fetchImpl: fetchImpl ?? ((...a) => fetch(...a)), gids });
    gids = tabs.gids;
    return tabs;
  };
}
