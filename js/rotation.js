// Keeping shelves fresh (SPEC 8.2 to 8.9, 8.11): fairness, surprise picks, Shelf Refresh,
// the New ribbon and recommendations. Pure functions: the time (now) and the random source
// (rng) are always passed in, so tests can use a fake clock and a seeded shuffle.

import { SLOT_COUNT, SPOTLIGHT } from './shelf.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const MAX_WEIGHT_HOURS = 24;
export const REFRESH_SETTLE_MS = 15 * 1000; // wait after a book closes before refreshing (8.5)
export const SPOTLIGHT_FROM_S = 0.85; // share of Spotlight refresh swaps that come from S (8.5)

// ---------- Fairness (8.6) ----------

/** 1 + hours since last shown (up to 24). Never shown gets the most. */
export function fairWeight(key, lastShown = {}, now = Date.now()) {
  const at = lastShown[key];
  if (!at) return 1 + MAX_WEIGHT_HOURS;
  return 1 + Math.min(Math.max(now - at, 0) / HOUR, MAX_WEIGHT_HOURS);
}

/** One book from candidates, weighted by fairness. Returns the book, or null if there are none. */
export function weightedPick(candidates, { lastShown = {}, now = Date.now(), rng = Math.random } = {}) {
  if (!candidates.length) return null;
  const weights = candidates.map((b) => fairWeight(b.key, lastShown, now));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidates.length; i += 1) {
    r -= weights[i];
    if (r < 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

/** Up to n different books, weighted by fairness. */
export function weightedPicks(candidates, n, opts) {
  const pool = candidates.slice();
  const out = [];
  while (out.length < n && pool.length) {
    const pick = weightedPick(pool, opts);
    out.push(pick);
    pool.splice(pool.indexOf(pick), 1);
  }
  return out;
}

// ---------- Filling a shelf (8.2, 8.3) ----------

/**
 * previous: the shelf's last 9 slots (keys or null).
 * keepable: keys allowed to stay where they are (books still visible on this shelf).
 * fillFrom: books that may fill empty slots. exclude: keys never placed by this fill.
 * Books keep their slot through a sync; gaps fill in reading order, fairness weighted.
 */
export function fillShelf({ previous = null, keepable, fillFrom, exclude = new Set(), lastShown, now, rng }) {
  const slots = Array.from({ length: SLOT_COUNT }, (_, i) => {
    const key = previous?.[i];
    return key && keepable.has(key) && !exclude.has(key) ? key : null;
  });
  const used = new Set(slots.filter(Boolean));
  const pool = fillFrom.filter((b) => !used.has(b.key) && !exclude.has(b.key));
  for (let i = 0; i < SLOT_COUNT && pool.length; i += 1) {
    if (slots[i]) continue;
    const pick = weightedPick(pool, { lastShown, now, rng });
    slots[i] = pick.key;
    pool.splice(pool.indexOf(pick), 1);
  }
  return slots;
}

/**
 * The Spotlight page (8.2). S fills the shelf; Shelf Only books stay if Shelf Refresh brought
 * them in. The surprise pick (if any) takes its stored slot. drop: keys that must leave
 * (last period's surprise pick).
 */
export function composeSpotlight({ previous, pools, surprise, drop = [], lastShown, now, rng }) {
  const surpriseKey = surprise?.key ?? null;
  const keepable = new Set([...pools.S, ...pools.O].map((b) => b.key));
  for (const k of drop) keepable.delete(k);
  const prev = previous ? previous.slice() : null;
  if (prev && surpriseKey) prev[surprise.slot] = null; // the pick's slot is reserved
  const slots = fillShelf({
    previous: prev,
    keepable,
    fillFrom: pools.S,
    exclude: new Set(surpriseKey ? [surpriseKey] : []),
    lastShown,
    now,
    rng,
  });
  if (surpriseKey) slots[surprise.slot] = surpriseKey;
  return slots;
}

/**
 * A genre tab (8.3). pinned: keys that must always be on the shelf (New to SGMS, Phase 11). A pinned
 * book missing from the shelf takes an empty spot, or else the spot of a book that is not pinned.
 */
export function composeGenre({ previous, books, pinned = null, lastShown, now, rng }) {
  const keepable = new Set(books.map((b) => b.key));
  if (!pinned?.size) return fillShelf({ previous, keepable, fillFrom: books, lastShown, now, rng });
  const prev = Array.from({ length: SLOT_COUNT }, (_, i) => (keepable.has(previous?.[i]) ? previous[i] : null));
  const missing = books.filter((b) => pinned.has(b.key) && !prev.includes(b.key));
  for (const book of missing) {
    let slot = prev.indexOf(null);
    if (slot < 0) slot = prev.findIndex((k) => !pinned.has(k));
    if (slot < 0) break;
    prev[slot] = book.key;
  }
  return fillShelf({ previous: prev, keepable, fillFrom: books, lastShown, now, rng });
}

// ---------- Surprise picks (8.4) ----------

/** Periods of everyMin, counted from local midnight: "2026-12-09#7". */
export function periodId(now, everyMin) {
  const d = new Date(now);
  const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const n = Math.floor((now - midnight) / (everyMin * 60 * 1000));
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}#${n}`;
}

/**
 * The surprise pick for right now. stored: the last { period, key, slot } (key null means the
 * roll failed this period). Returns the new stored value, or null when surprise picks are off.
 * A period's pick never changes mid-period. Pause Rotation (paused) freezes the current pick.
 */
export function surpriseFor(stored, {
  enabled, everyMin, chance, O, paused = false, lastShown, now = Date.now(), rng = Math.random,
}) {
  if (!enabled || !O.length) return null;
  const okKeys = new Set(O.map((b) => b.key));
  const stillValid = stored && (stored.key === null || okKeys.has(stored.key));
  if (paused) return stillValid ? stored : null;
  const period = periodId(now, everyMin);
  if (stored?.period === period && stillValid) return stored;

  // A new period, or the pick left the sheet: roll once.
  const sameperiod = stored?.period === period;
  if (!sameperiod && rng() * 100 >= chance) return { period, key: null, slot: null };
  const choices = O.filter((b) => b.key !== stored?.key);
  const book = weightedPick(choices.length ? choices : O, { lastShown, now, rng });
  return { period, key: book.key, slot: Math.floor(rng() * SLOT_COUNT) };
}

// ---------- Shelf Refresh (8.5) ----------

/** Can this shelf refresh at all? Only if it has an eligible book not on screen. */
export function canRefresh(shelf, { pools, slots, surpriseKey = null }) {
  const onScreen = new Set(slots.filter(Boolean));
  if (shelf === SPOTLIGHT) {
    if (pools.S.length < SLOT_COUNT) return false;
    return [...pools.S, ...pools.O].some((b) => !onScreen.has(b.key) && b.key !== surpriseKey);
  }
  return (pools.G.get(shelf)?.length ?? 0) > SLOT_COUNT;
}

/** Is a refresh due? Never with a book or the panel open, while paused, or soon after a close. */
export function refreshDue({ now, lastRefreshAt, everyMin, bookOpen, panelOpen, pauseUntil = 0, lastClosedAt = 0 }) {
  if (bookOpen || panelOpen || now < pauseUntil) return false;
  if (now - lastClosedAt < REFRESH_SETTLE_MS) return false;
  return now - lastRefreshAt >= everyMin * 60 * 1000;
}

/** How many books to swap: Exact, or Random up to (1 to n). */
export const refreshCount = (n, mode, rng = Math.random) => (mode === 'Random up to' ? 1 + Math.floor(rng() * n) : n);

/**
 * Which slots change and what comes in. Returns [{ slot, key }], possibly shorter than count.
 * Leaving: random filled slots, never the surprise pick or the most recently closed book.
 * Coming in: Spotlight 85% S / 15% O (falls back to the other pool); genre tabs from G.
 */
export function planRefresh(shelf, {
  slots, pools, count, surpriseKey = null, lastClosedKey = null, lastShown, now, rng = Math.random,
}) {
  const onScreen = new Set(slots.filter(Boolean));
  const pinned = pools.pinned?.get(shelf) ?? new Set(); // New to SGMS: the 6 newest never leave
  const leaving = slots
    .map((key, slot) => ({ key, slot }))
    .filter((x) => x.key && x.key !== surpriseKey && x.key !== lastClosedKey && !pinned.has(x.key));
  const fresh = (list) => list.filter((b) => !onScreen.has(b.key) && b.key !== surpriseKey);
  let S = fresh(shelf === SPOTLIGHT ? pools.S : (pools.G.get(shelf) ?? []));
  let O = shelf === SPOTLIGHT ? fresh(pools.O) : [];

  const swaps = [];
  while (swaps.length < count && leaving.length) {
    let from = shelf === SPOTLIGHT && rng() >= SPOTLIGHT_FROM_S ? 'O' : 'S';
    if (from === 'O' && !O.length) from = 'S';
    if (from === 'S' && !S.length) from = 'O';
    const pool = from === 'S' ? S : O;
    if (!pool.length) break;
    const book = weightedPick(pool, { lastShown, now, rng });
    const out = leaving.splice(Math.floor(rng() * leaving.length), 1)[0];
    swaps.push({ slot: out.slot, key: book.key, left: out.key });
    S = S.filter((b) => b.key !== book.key);
    O = O.filter((b) => b.key !== book.key);
  }
  return swaps;
}

// ---------- The New ribbon (8.11) ----------

export const isNew = (key, firstSeen = {}, days = 7, now = Date.now()) => {
  const at = firstSeen?.[key];
  return !!at && now - at < days * DAY;
};

/** Which ribbon a book wears: the Surprise Pick ribbon wins over New. */
export const ribbonFor = (key, { surpriseKey, firstSeen, newRibbonDays, now }) => {
  if (key && key === surpriseKey) return 'surprise';
  return isNew(key, firstSeen, newRibbonDays, now) ? 'new' : null;
};

// ---------- Recommendations (8.9) ----------

/**
 * Up to 3 books sharing a genre with the open one, preferring books not on screen.
 * If fewer than 2 are found off screen, tops up from on-screen books. Empty means no strip.
 */
export function recommend(book, visible, { onScreen = new Set(), lastShown, now, rng = Math.random } = {}) {
  const shares = visible.filter((b) => b.key !== book.key && b.genres.some((g) => book.genres.includes(g)));
  const off = shares.filter((b) => !onScreen.has(b.key));
  const picks = weightedPicks(off, 3, { lastShown, now, rng });
  if (picks.length < 2) {
    const on = shares.filter((b) => onScreen.has(b.key));
    picks.push(...weightedPicks(on, 3 - picks.length, { lastShown, now, rng }));
  }
  return picks;
}
