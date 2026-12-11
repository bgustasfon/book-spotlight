// Which books go in which slot (SPEC 8.1 to 8.3, 8.10 sayings). Pure functions only.
// Phase 2 picks at random; Phase 5 swaps in fairness weighting, surprise picks and refresh.

import { GENRES, TEACHER_PICKS } from './books.js';

export const SLOT_COUNT = 9;
export const SPOTLIGHT = 'Spotlight';

// Small seeded random generator, so tests (and Phase 5's fake clock) can repeat a shuffle.
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * books: the visible books only (catalog.js applies the summary rule, SPEC 4.3).
 * Returns { S, O, G } where G maps each genre, and Teacher Picks, to its books (S and O).
 */
export function buildPools(books) {
  const S = books.filter((b) => b.status === 'Spotlight + Shelf');
  const O = books.filter((b) => b.status === 'Shelf Only');
  const G = new Map(GENRES.map((g) => [g, books.filter((b) => b.status !== 'Hidden' && b.genres.includes(g))]));
  G.set(TEACHER_PICKS, books.filter((b) => b.status !== 'Hidden' && b.teacherPick));
  return { S, O, G };
}

// The books a shelf may draw from (8.2, 8.3). Shelf Only books never fill the Spotlight page here.
export function candidatesFor(shelf, pools) {
  return shelf === SPOTLIGHT ? pools.S : (pools.G.get(shelf) ?? []);
}

// Bottom bar order (7.3): Spotlight, then genres (and Teacher Picks) in Tab Order that have a visible book.
export function visibleTabs(tabOrder, pools) {
  return [SPOTLIGHT, ...tabOrder.filter((t) => t !== SPOTLIGHT && (pools.G.get(t)?.length ?? 0) > 0)];
}

/**
 * Fills a shelf's nine slots. previous: the shelf's last slots (book keys or null).
 * Books still allowed keep their slot, so nothing jumps around after a sheet sync.
 * Gaps left by removed books stay put; new books fill the earliest gaps first.
 * Returns an array of 9 book keys or null (null = empty spot).
 */
export function fillSlots(previous, candidates, rng = Math.random) {
  const allowed = new Set(candidates.map((b) => b.key));
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => (previous && allowed.has(previous[i]) ? previous[i] : null));
  const used = new Set(slots.filter(Boolean));
  const pool = candidates.filter((b) => !used.has(b.key));
  for (let i = 0; i < SLOT_COUNT && pool.length; i += 1) {
    if (slots[i]) continue;
    const pick = Math.floor(rng() * pool.length);
    slots[i] = pool.splice(pick, 1)[0].key;
  }
  return slots;
}

/**
 * Sayings for the empty slots of one shelf, in slot order (8.10).
 * custom: settings.sayings (5 strings, blanks ignored). mode: 'Rotate' | 'Single'.
 * defaults: { general: [...], sports: [...] } from strings.js.
 */
export function sayingsFor(emptyCount, { custom = [], mode = 'Rotate', shelf, defaults }) {
  const filled = custom.map((s) => String(s ?? '').trim()).filter(Boolean);
  let list;
  if (filled.length) list = mode === 'Single' ? [filled[0]] : filled;
  else list = shelf === 'Sports' ? defaults.sports : defaults.general;
  return Array.from({ length: emptyCount }, (_, i) => list[i % list.length]);
}

// Tiny string hash (FNV-1a), used for stand-in cover colours.
export function hashString(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// Paged bottom bar (Phase 9, SPEC 7.3). Up to 8 genres share one row, as before. With more,
// pages fill in Tab Order, 7 genres each, and only the last page can be short (9 genres: 7 + 2).
// Genres with no books are already left out, so the ones after them move up (Brad 2026-12-10).
// A Next page bookmark turns between pages; the bar centres a short last page.
export const BAR_SINGLE_ROW_MAX = 8;
export const BAR_PAGE_SIZE = 7;

/** genres: the genre tabs in bar order (Spotlight left out). Returns an array of pages. */
export function barPages(genres, size = BAR_PAGE_SIZE, singleMax = BAR_SINGLE_ROW_MAX) {
  if (genres.length <= singleMax) return [genres.slice()];
  const pages = [];
  for (let i = 0; i < genres.length; i += size) pages.push(genres.slice(i, i + size));
  return pages;
}

/** The page holding tab, or -1 (Spotlight is on every page, so it is never "on" one). */
export function pageOf(pages, tab) {
  return pages.findIndex((p) => p.includes(tab));
}
