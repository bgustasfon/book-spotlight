// Teacher panel logic with no DOM (SPEC 8.7, 8.11, 11): the corner hold, the passcode keypad,
// unseen badges and the owl, switches, pause time and first-seen records. Clocks and timers
// are passed in so tests can run them instantly.

export const HOLD_MS = 5000;
export const MAX_WRONG = 5;
export const LOCKOUT_MS = 60 * 1000;
export const PASSCODE_LENGTH = 4;

/**
 * The 5-second hold. start() on pointerdown in the corner, cancel() when the finger lifts,
 * leaves or another finger lands. onHeld fires once if the hold lasts.
 */
export function createHold({ onHeld, ms = HOLD_MS, timers = globalThis }) {
  let timer = null;
  return {
    start() {
      if (timer) return;
      timer = timers.setTimeout(() => { timer = null; onHeld(); }, ms);
    },
    cancel() {
      if (timer) timers.clearTimeout(timer);
      timer = null;
    },
    get holding() { return timer !== null; },
  };
}

/** Does the panel need a passcode? Lock on with a valid code only (Missing Passcode fallback). */
export const needsPasscode = (settings) => !!settings.passcodeLock && /^\d{4}$/.test(String(settings.passcode ?? ''));

/**
 * The keypad. press(digit) returns:
 *   'more'    keep typing
 *   'ok'      right code
 *   'wrong'   wrong code (the keypad shakes and clears)
 *   'locked'  5 wrong tries: presses are ignored for 60 seconds
 */
export function createKeypad({ code, now = Date.now }) {
  let entered = '';
  let wrong = 0;
  let lockedUntil = 0;
  return {
    get entered() { return entered; },
    get locked() { return now() < lockedUntil; },
    get lockedFor() { return Math.max(0, lockedUntil - now()); },
    press(digit) {
      if (now() < lockedUntil) return 'locked';
      entered += String(digit);
      if (entered.length < PASSCODE_LENGTH) return 'more';
      const ok = entered === code;
      entered = '';
      if (ok) {
        wrong = 0;
        return 'ok';
      }
      wrong += 1;
      if (wrong >= MAX_WRONG) {
        wrong = 0;
        lockedUntil = now() + LOCKOUT_MS;
        return 'locked';
      }
      return 'wrong';
    },
    back() { entered = entered.slice(0, -1); },
    clear() { entered = ''; },
  };
}

// Seen ids for review items share the seenCards store with flag cards.
export const reviewSeenId = (summaryIdText) => `review:${summaryIdText}`;
const isCombinedCard = (card) => card.type === 'summaryNeedsApproval' && card.cells.length === 0 && card.rows.length === 0;

/**
 * Counts, badges and the owl (11.2, 11.3).
 * cards: every Things to Check card. review: catalog.review. seen: Set of seen ids.
 * The single "summaries need approval" card shows "!" while any waiting summary is unseen.
 */
export function panelStatus({ cards = [], review = [], seen = new Set(), owlAlert = true, connected = true }) {
  const reviewUnseen = review.some((r) => !seen.has(reviewSeenId(r.id)));
  const cardUnseen = (card) => (isCombinedCard(card) ? reviewUnseen : !seen.has(card.id));
  // The combined summaries card doesn't light up Things to Check: Summaries to Review has its own badge.
  const checkUnseen = cards.some((c) => !isCombinedCard(c) && !seen.has(c.id));
  return {
    checkCount: cards.length,
    reviewCount: review.length,
    checkUnseen,
    reviewUnseen,
    setupAlert: !connected,
    cardUnseen,
    owl: !!owlAlert && (checkUnseen || reviewUnseen),
  };
}

/**
 * Drops seen ids for problems that have gone away, so a problem that comes back later shows
 * its "!" again, and storage doesn't grow.
 */
export function pruneSeen(seen, cards, review) {
  const keep = new Set([...cards.map((c) => c.id), ...review.map((r) => reviewSeenId(r.id))]);
  return new Set([...seen].filter((id) => keep.has(id)));
}

// ---------- Switches (11.3): saved on this kiosk only, never touched by a sheet sync ----------

export const DEFAULT_SWITCHES = { sound: false, volume: 70 };

export function readSwitches(saved) {
  const s = { ...DEFAULT_SWITCHES };
  if (saved && typeof saved === 'object') {
    if (typeof saved.sound === 'boolean') s.sound = saved.sound;
    const v = Number(saved.volume);
    if (Number.isFinite(v)) s.volume = Math.min(100, Math.max(0, Math.round(v)));
  }
  return s;
}

// ---------- Pause Rotation (8.7) ----------

/** Milliseconds of pause left, 0 when not paused. pauseUntil is a stored time stamp. */
export const pauseLeft = (pauseUntil, now = Date.now()) => Math.max(0, Number(pauseUntil) - now || 0);

/** Tapping the switch: start a pause of pauseLengthMin, or end one early. */
export const togglePause = (pauseUntil, pauseLengthMin, now = Date.now()) => (pauseLeft(pauseUntil, now) > 0
  ? 0 : now + pauseLengthMin * 60 * 1000);

/** "49 min", "1 h 20 min". units: STRINGS.panel.units, passed in so tests need no DOM. */
export function formatLeft(ms, units = { min: 'min', h: 'h' }) {
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `${min} ${units.min}`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} ${units.h} ${m} ${units.min}` : `${h} ${units.h}`;
}

// ---------- First seen, for the New ribbon (8.11) ----------

/**
 * Records when each book was first seen. A missing record (new kiosk, wiped browser) marks
 * every current book as old (time 0), so only books added afterwards get the ribbon.
 * Returns a new object.
 */
export function recordFirstSeen(record, keys, now = Date.now()) {
  const fresh = !record || typeof record !== 'object';
  const next = fresh ? {} : { ...record };
  for (const key of keys) if (!(key in next)) next[key] = fresh ? 0 : now;
  return next;
}

/** Clear New Ribbons: every current book becomes old. */
export function clearNewRibbons(record, keys) {
  const next = { ...(record ?? {}) };
  for (const key of keys) next[key] = 0;
  return next;
}

// Short form of the sheet key for Setup: "2PACX-1vSF...g5"
export const shortKey = (key) => (key && key.length > 16 ? `${key.slice(0, 10)}...${key.slice(-4)}` : key ?? '');
