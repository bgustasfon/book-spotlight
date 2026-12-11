// Settings tab: find settings by label anywhere on the card layout (SPEC 3.3, 4.2).
// Pure functions: rows in, settings, cell references, themes and issues out.

import { cellRef } from './csv.js';
import {
  GENRES, genreFromName, TEACHER_PICKS, SPECIAL_TABS, specialTabFromName,
} from './books.js';

export const THEMES = [
  { name: 'Back to School', type: 'Season' },
  { name: 'Fall', type: 'Season' },
  { name: 'Halloween', type: 'Event' },
  { name: 'Thanksgiving', type: 'Event' },
  { name: 'Christmas', type: 'Event' },
  { name: 'Winter', type: 'Season' },
  { name: 'Lunar New Year', type: 'Event' },
  { name: "Valentine's Day", type: 'Event' },
  { name: "Presidents' Day", type: 'Event' },
  { name: "St. Patrick's Day", type: 'Event' },
  { name: 'Spring', type: 'Season' },
  { name: 'Earth Day', type: 'Event' },
  { name: 'Summer', type: 'Season' },
];
const THEME_NAMES = THEMES.map((t) => t.name);

// Teacher Picks sits after Spotlight; the Phase 11 tabs go at the end, after the genres.
const LATER_TABS = SPECIAL_TABS.filter((t) => t !== TEACHER_PICKS);
const DEFAULT_TABS = ['Spotlight', TEACHER_PICKS, ...GENRES, ...LATER_TABS];

// Lookup Sources card (Phase 9.7): the sources the kiosk searches for covers, summaries and stars,
// tried top to bottom. Names match the adapters in lookup.js and the sheet's dropdown.
export const LOOKUP_SOURCES = ['Open Library', 'Wikipedia', 'Apple Books', 'Google Books'];
const SOURCE_ALIASES = { itunes: 'Apple Books', 'apple books readers': 'Apple Books' };
const SOURCE_NUMBERS = [1, 2, 3, 4, 5];

/** Source 1 to 5 cells -> the sources to use, in order. Blanks, repeats and unknown names are skipped. */
export function resolveSources(values) {
  const out = [];
  for (const raw of values) {
    const t = String(raw ?? '').trim().toLowerCase();
    if (!t || t === 'off') continue;
    const name = LOOKUP_SOURCES.find((s) => s.toLowerCase() === t) ?? SOURCE_ALIASES[t];
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}
// Tab 1 (Spotlight) plus one Tab row per genre and special tab: Tab 1 to 20 since Phase 11.
const TAB_NUMBERS = DEFAULT_TABS.map((_, i) => i + 1);

// label (normalised) -> definition. Order matches SPEC 3.3.
const DEFS = [
  ['banner title', 'bannerTitle', { type: 'text', def: 'Book Spotlight', max: 20 }],
  ['text size', 'textSize', { type: 'enum', def: 'Normal', options: ['Normal', 'Large', 'Extra Large'] }],
  ['reduced motion', 'reducedMotion', { type: 'bool', def: false }],
  ['new ribbon days', 'newRibbonDays', { type: 'int', def: 7, min: 1, max: 60 }],
  ['passcode lock', 'passcodeLock', { type: 'bool', def: false }],
  ['passcode', 'passcode', { type: 'passcode', def: '1111' }],
  ['owl alert', 'owlAlert', { type: 'bool', def: true }],
  ['idle reset', 'idleResetMin', { type: 'int', def: 2, min: 1, max: 30 }],
  ['open book auto-close', 'openBookCloseMin', { type: 'int', def: 2, min: 1, max: 30 }],
  ['shelf refresh every', 'refreshEveryMin', { type: 'int', def: 15, min: 5, max: 120 }],
  ['books refreshed', 'booksRefreshed', { type: 'int', def: 4, min: 1, max: 9 }],
  ['refresh count', 'refreshCount', { type: 'enum', def: 'Exact', options: ['Exact', 'Random up to'] }],
  ['refresh style', 'refreshStyle', { type: 'enum', def: 'One by one', options: ['One by one', 'All at once'] }],
  ['pause length', 'pauseLengthMin', { type: 'int', def: 50, min: 5, max: 240 }],
  ['spotlight theme', 'spotlightTheme', { type: 'enum', def: 'Auto Theme', options: ['Auto Theme', 'No Theme', 'Seasonal'] }],
  ['chosen theme', 'chosenTheme', { type: 'enum', def: 'Christmas', options: THEME_NAMES }],
  ['seasonal touches in genre rooms', 'seasonalTouches', { type: 'bool', def: true }],
  ['empty spot sayings', 'sayingsMode', { type: 'enum', def: 'Rotate', options: ['Rotate', 'Single'] }],
  ...[1, 2, 3, 4, 5].map((n) => [`saying ${n}`, `saying${n}`, { type: 'text', def: '', max: 25, allowBlank: true }]),
  ['empty spot animation cooldown', 'emptySpotCooldownMin', { type: 'int', def: 5, min: 1, max: 60 }],
  ['surprise picks', 'surprisePicks', { type: 'bool', def: true }],
  ['surprise pick changes every', 'surpriseEveryMin', { type: 'int', def: 60, min: 10, max: 240 }],
  ['surprise pick chance', 'surpriseChance', { type: 'int', def: 100, min: 0, max: 100, percent: true }],
  ['surprise pick animations', 'surpriseAnimations', { type: 'bool', def: true }],
  ...TAB_NUMBERS.map((n) => [`tab ${n}`, `tab${n}`, { type: 'tab' }]),
  ...SOURCE_NUMBERS.map((n) => [`source ${n}`, `source${n}`, { type: 'source' }]),
  // Browser keys are public by design; the librarian limits it to the kiosk's address in Google Cloud.
  ['google books key', 'googleBooksKey', { type: 'key', def: '' }],
  // Phase 11: the author whose books fill the Author Spotlight tab. Blank: no Author Spotlight tab.
  // Not labelled "Author Spotlight", which is also a Tab row value and would be found first.
  ['featured author', 'authorSpotlight', { type: 'text', def: '', max: 60, allowBlank: true }],
].map(([label, key, def]) => ({ label, key, ...def }));

const BY_LABEL = new Map(DEFS.map((d) => [d.label, d]));

export function defaultSettings() {
  const s = {};
  for (const d of DEFS) if (d.type !== 'tab' && d.type !== 'source' && !/^saying\d$/.test(d.key)) s[d.key] = d.def;
  s.sayings = ['', '', '', '', ''];
  s.tabOrder = [...DEFAULT_TABS];
  s.sources = [...LOOKUP_SOURCES];
  return s;
}

// "Idle Reset (minutes) · default 2" -> "idle reset"; "Seasonal Touches...\ndefault TRUE" -> first line.
export function normaliseLabel(text) {
  let t = String(text ?? '').split('\n')[0];
  t = t.split(' · ')[0];
  t = t.trim().replace(/\((minutes|%)\)$/i, '');
  return t.trim().replace(/\s+/g, ' ').toLowerCase();
}

// The one place that knows a boolean cell: Google exports ticked boxes as TRUE.
export function parseBool(text) {
  const t = String(text ?? '').trim().toUpperCase();
  if (t === 'TRUE') return true;
  if (t === 'FALSE') return false;
  return null;
}

// Shorten to fit, ending with an ellipsis (SPEC 4.2 Too Long).
export function truncate(text, max) {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * "Aug 1", "August 1", "aug1", "Sept 3" -> { month: 8, day: 1 }. Also accepts 8/1 and 8/1/2026,
 * because Google Sheets can turn a typed date into a real date cell. Returns null if unreadable.
 */
export function parseMonthDay(text) {
  const t = String(text ?? '').trim().toLowerCase();
  let month;
  let day;
  let m = t.match(/^([a-z]+)\.?\s*(\d{1,2})(st|nd|rd|th)?$/);
  if (m) {
    // "Aug", "Augu", "August" and "Sept" all work; a word must be at least 3 letters of a month.
    const word = m[1] === 'sept' ? 'sep' : m[1];
    const idx = word.length >= 3 ? MONTHS.findIndex((full) => full.startsWith(word)) : -1;
    if (idx === -1) return null;
    month = idx + 1;
    day = Number(m[2]);
  } else if ((m = t.match(/^(\d{1,2})\/(\d{1,2})(\/\d{2,4})?$/))) {
    month = Number(m[1]);
    day = Number(m[2]);
  } else if ((m = t.match(/^\d{4}-(\d{1,2})-(\d{1,2})$/))) {
    month = Number(m[1]);
    day = Number(m[2]);
  } else {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null;
  return { month, day };
}

// Day of a leap year (1 to 366), so Feb 29 always has a place.
export function dayOfYear({ month, day }) {
  let n = day;
  for (let i = 0; i < month - 1; i += 1) n += DAYS_IN_MONTH[i];
  return n;
}

// Each range is a set of day numbers; a range whose end is before its start wraps past New Year.
export function rangeDays(start, end) {
  const a = dayOfYear(start);
  const b = dayOfYear(end);
  const days = new Set();
  if (a <= b) for (let d = a; d <= b; d += 1) days.add(d);
  else {
    for (let d = a; d <= 366; d += 1) days.add(d);
    for (let d = 1; d <= b; d += 1) days.add(d);
  }
  return days;
}

export function rangesOverlap(a, b) {
  const days = rangeDays(a.start, a.end);
  for (const d of rangeDays(b.start, b.end)) if (days.has(d)) return true;
  return false;
}

function readValue(def, raw, cell, issues) {
  const text = String(raw ?? '').trim();
  switch (def.type) {
    case 'text': {
      if (!text) return def.def;
      if (Array.from(text).length > def.max) {
        issues.push({ type: 'tooLong', tab: 'Settings', cells: [cell], setting: def.key, value: text, max: def.max });
        return truncate(text, def.max);
      }
      return text;
    }
    case 'passcode':
      return text;
    case 'bool': {
      const b = parseBool(text);
      return b === null ? def.def : b;
    }
    case 'enum': {
      // Dropdown cells: an unknown value falls back to the default without a card (SPEC 3.3).
      const found = def.options.find((o) => o.toLowerCase() === text.toLowerCase());
      return found ?? def.def;
    }
    case 'int': {
      const cleaned = def.percent ? text.replace(/%$/, '').trim() : text;
      const n = cleaned === '' ? NaN : Number(cleaned);
      if (!Number.isFinite(n)) {
        issues.push({ type: 'outOfRange', tab: 'Settings', cells: [cell], setting: def.key, value: text, min: def.min, max: def.max, used: def.def, why: 'notNumber' });
        return def.def;
      }
      const rounded = Math.round(n);
      if (rounded > def.max || rounded < def.min) {
        const used = rounded > def.max ? def.max : def.min;
        issues.push({ type: 'outOfRange', tab: 'Settings', cells: [cell], setting: def.key, value: text, min: def.min, max: def.max, used, why: rounded > def.max ? 'tooHigh' : 'tooLow' });
        return used;
      }
      return rounded;
    }
    default:
      return text;
  }
}

// Tab 1 is always Spotlight; every genre and special tab appears at most once in Tabs 2 to 20
// (SPEC 4.2). Blank or unknown slots take the next unused tab in default order. Older sheets with
// only Tab 1 to 9 or 1 to 15 still list every genre, and Teacher Picks goes right after Spotlight.
export function resolveTabOrder(tabValues, tabCells, issues) {
  const order = ['Spotlight'];
  const used = new Set();
  const slots = [];
  for (let i = 1; i < DEFAULT_TABS.length; i += 1) {
    const genre = specialTabFromName(tabValues[i]) ?? genreFromName(tabValues[i]);
    if (genre && used.has(genre)) {
      issues.push({ type: 'duplicateTab', tab: 'Settings', cells: [tabCells[i]].filter(Boolean), tabNumber: i + 1, genre });
      slots.push(null);
    } else if (genre) {
      used.add(genre);
      slots.push(genre);
    } else {
      slots.push(null);
    }
  }
  // Blank slots take genres only. Teacher Picks, when no row names it, goes right after Spotlight;
  // the Phase 11 tabs, when no row names them, go at the end.
  const unused = GENRES.filter((g) => !used.has(g));
  for (const s of slots) {
    const tab = s ?? unused.shift();
    if (tab) order.push(tab);
  }
  order.push(...unused);
  if (!used.has(TEACHER_PICKS)) order.splice(1, 0, TEACHER_PICKS);
  for (const t of LATER_TABS) if (!used.has(t)) order.push(t);
  return order;
}

// Finds the "Theme | On | Start | End" header and reads rows below it until Theme is blank.
export function parseThemeCalendar(rows, issues) {
  const themes = [];
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < rows[r].length; c += 1) {
      const head = rows[r].slice(c, c + 4).map((x) => String(x ?? '').trim().toLowerCase());
      if (head.join('|') !== 'theme|on|start|end') continue;
      for (let rr = r + 1; rr < rows.length; rr += 1) {
        const cells = rows[rr] ?? [];
        const name = String(cells[c] ?? '').trim();
        if (!name) break;
        const known = THEMES.find((t) => t.name.toLowerCase() === name.toLowerCase());
        // Unknown names are skipped: themes are fixed in code (SPEC 3.4).
        if (!known) continue;
        const start = parseMonthDay(cells[c + 2]);
        const end = parseMonthDay(cells[c + 3]);
        const theme = {
          name: known.name,
          type: known.type,
          // A blank or unreadable box counts as not ticked.
          on: parseBool(cells[c + 1]) === true,
          start,
          end,
          row: rr + 1,
          cells: { on: cellRef(rr, c + 1), start: cellRef(rr, c + 2), end: cellRef(rr, c + 3) },
          valid: Boolean(start && end),
        };
        if (!start) issues.push({ type: 'badDate', tab: 'Settings', cells: [theme.cells.start], theme: known.name, value: String(cells[c + 2] ?? '').trim() });
        if (!end) issues.push({ type: 'badDate', tab: 'Settings', cells: [theme.cells.end], theme: known.name, value: String(cells[c + 3] ?? '').trim() });
        themes.push(theme);
      }
      return themes;
    }
  }
  return themes;
}

// Overlapping On events (seasons are allowed to sit under events).
export function findThemeOverlaps(themes) {
  const events = themes.filter((t) => t.type === 'Event' && t.on && t.valid);
  const out = [];
  for (let i = 0; i < events.length; i += 1) {
    for (let j = i + 1; j < events.length; j += 1) {
      if (rangesOverlap(events[i], events[j])) out.push([events[i], events[j]]);
    }
  }
  return out;
}

export function isSettingsSheet(rows) {
  return rows.some((r) => r.some((cell) => normaliseLabel(cell) === 'banner title'));
}

/**
 * rows: CSV rows of the Settings tab.
 * Returns { settings, cells, themes, issues }. cells maps a setting key to its value cell (A1).
 */
export function parseSettings(rows) {
  const issues = [];
  const settings = defaultSettings();
  const cells = {};
  const found = {};

  rows.forEach((row, r) => {
    row.forEach((text, c) => {
      const def = BY_LABEL.get(normaliseLabel(text));
      // The first match wins, so a stray copy of a label lower down cannot override it.
      if (!def || found[def.key] !== undefined) return;
      found[def.key] = String(row[c + 1] ?? '');
      cells[def.key] = cellRef(r, c + 1);
    });
  });

  for (const def of DEFS) {
    if (def.type === 'tab' || def.type === 'source' || found[def.key] === undefined) continue; // missing labels: silent default
    const value = readValue(def, found[def.key], cells[def.key], issues);
    const saying = def.key.match(/^saying(\d)$/);
    if (saying) settings.sayings[Number(saying[1]) - 1] = value;
    else settings[def.key] = value;
  }

  if (settings.passcodeLock && !/^\d{4}$/.test(settings.passcode)) {
    issues.push({ type: 'missingPasscode', tab: 'Settings', cells: [cells.passcode ?? cells.passcodeLock].filter(Boolean) });
  }

  const tabValues = TAB_NUMBERS.map((n) => found[`tab${n}`] ?? '');
  const tabCells = TAB_NUMBERS.map((n) => cells[`tab${n}`]);
  settings.tabOrder = resolveTabOrder(tabValues, tabCells, issues);

  // A sheet from before Phase 9.7 has no Lookup Sources card: keep every source, in the usual order.
  // With the card, all five blank means "look nothing up".
  const sourceValues = SOURCE_NUMBERS.map((n) => found[`source${n}`]);
  if (sourceValues.some((v) => v !== undefined)) settings.sources = resolveSources(sourceValues);

  const themes = parseThemeCalendar(rows, issues);
  for (const [a, b] of findThemeOverlaps(themes)) {
    issues.push({ type: 'themeOverlap', tab: 'Settings', rows: [a.row, b.row], themes: [a.name, b.name] });
  }

  if (settings.spotlightTheme === 'Seasonal') {
    const chosen = themes.find((t) => t.name === settings.chosenTheme);
    if (chosen && !chosen.on) {
      issues.push({ type: 'themeOff', tab: 'Settings', cells: [chosen.cells.on], theme: chosen.name });
    } else if (!chosen && themes.length) {
      // Not in the Theme Calendar at all, so No Theme shows; point at the Chosen Theme cell.
      issues.push({ type: 'themeOff', tab: 'Settings', cells: [cells.chosenTheme].filter(Boolean), theme: settings.chosenTheme, missing: true });
    }
  }

  return { settings, cells, themes, issues };
}
