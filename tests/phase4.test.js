import { group, test, assert, assertEqual } from './harness.js';
import {
  createHold, needsPasscode, createKeypad, panelStatus, pruneSeen, reviewSeenId, readSwitches, DEFAULT_SWITCHES,
  pauseLeft, togglePause, formatLeft, recordFirstSeen, clearNewRibbons, shortKey, LOCKOUT_MS, HOLD_MS,
} from '../js/panelState.js';
import { checkConnections } from '../js/connections.js';
import { STRINGS } from '../js/strings.js';

function fakeTimers() {
  let now = 0;
  let id = 0;
  const pending = new Map();
  return {
    setTimeout(fn, ms) { id += 1; pending.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(h) { pending.delete(h); },
    advance(ms) {
      now += ms;
      for (const [h, t] of [...pending]) if (t.at <= now) { pending.delete(h); t.fn(); }
    },
  };
}

const card = (id, extra = {}) => ({ id, type: 'missingGenre', cells: ['C2'], rows: [], ...extra });
const combined = { id: 'summaryNeedsApproval:Books:', type: 'summaryNeedsApproval', cells: [], rows: [] };

group('Phase 4: opening the panel (11.1)', () => {
  test('a 5-second hold opens it; lifting early does not', () => {
    const t = fakeTimers();
    let opened = 0;
    const hold = createHold({ onHeld: () => { opened += 1; }, timers: t });
    hold.start();
    t.advance(HOLD_MS - 1);
    hold.cancel();
    t.advance(10);
    assertEqual(opened, 0, 'lifted too soon');
    hold.start();
    t.advance(HOLD_MS);
    assertEqual(opened, 1);
    assert(!hold.holding);
  });
  test('passcode only when the lock is on and the code is 4 digits (Missing Passcode fallback)', () => {
    assert(needsPasscode({ passcodeLock: true, passcode: '2468' }));
    assert(!needsPasscode({ passcodeLock: false, passcode: '2468' }));
    assert(!needsPasscode({ passcodeLock: true, passcode: '12a' }), 'invalid code opens without one');
    assert(!needsPasscode({ passcodeLock: true, passcode: '12345' }));
  });
  test('right code opens; wrong code is reported and clears', () => {
    const pad = createKeypad({ code: '2468' });
    for (const d of [2, 4, 6]) assertEqual(pad.press(d), 'more');
    assertEqual(pad.press(8), 'ok');
    for (const d of [1, 1, 1]) pad.press(d);
    assertEqual(pad.press(1), 'wrong');
    assertEqual(pad.entered, '');
  });
  test('5 wrong tries ignore the keypad for 60 seconds', () => {
    let now = 0;
    const pad = createKeypad({ code: '2468', now: () => now });
    const wrong = () => { let r; for (let i = 0; i < 4; i += 1) r = pad.press(1); return r; };
    for (let i = 0; i < 4; i += 1) assertEqual(wrong(), 'wrong');
    assertEqual(wrong(), 'locked');
    assertEqual(pad.press(2), 'locked', 'even the right digits are ignored');
    now += LOCKOUT_MS - 1;
    assert(pad.locked);
    now += 1;
    for (const d of [2, 4, 6]) pad.press(d);
    assertEqual(pad.press(8), 'ok', 'works again after the lockout');
  });
});

group('Phase 4: counts, badges and the owl (11.2, 11.3)', () => {
  const review = [{ id: 'a#1' }, { id: 'b#2' }];
  test('counts are the number of cards and waiting summaries', () => {
    const st = panelStatus({ cards: [card('x'), card('y'), combined], review });
    assertEqual([st.checkCount, st.reviewCount], [3, 2]);
  });
  test('the owl shows only when something is unseen and Owl Alert is TRUE', () => {
    const seenAll = new Set(['x', reviewSeenId('a#1'), reviewSeenId('b#2')]);
    assert(panelStatus({ cards: [card('x')], review, seen: new Set() }).owl);
    assert(!panelStatus({ cards: [card('x')], review, seen: seenAll }).owl, 'everything seen');
    assert(!panelStatus({ cards: [card('x')], review, seen: new Set(), owlAlert: false }).owl, 'Owl Alert FALSE');
    assert(panelStatus({ cards: [card('x')], review, seen: new Set(), owlAlert: false }).checkUnseen, 'badges still work with the owl off');
  });
  test('a new card or summary turns its badge on; seeing it turns it off', () => {
    let st = panelStatus({ cards: [card('x'), card('y')], review, seen: new Set(['x', reviewSeenId('a#1')]) });
    assertEqual([st.checkUnseen, st.reviewUnseen], [true, true]);
    st = panelStatus({ cards: [card('x'), card('y')], review, seen: new Set(['x', 'y', reviewSeenId('a#1'), reviewSeenId('b#2')]) });
    assertEqual([st.checkUnseen, st.reviewUnseen], [false, false]);
  });
  test('the combined summaries card shows "!" with the summaries, but only Summaries to Review gets the badge', () => {
    const st = panelStatus({ cards: [combined], review, seen: new Set([combined.id]) });
    assert(st.cardUnseen(combined), 'unseen while a summary is unseen');
    assert(!st.checkUnseen, 'Things to Check badge stays off');
    assert(st.reviewUnseen);
  });
  test('approving drops the review count straight away', () => {
    assertEqual(panelStatus({ review }).reviewCount, 2);
    assertEqual(panelStatus({ review: review.slice(1) }).reviewCount, 1);
  });
  test('No sheet connected lights up Setup', () => {
    assert(panelStatus({ connected: false }).setupAlert);
    assert(!panelStatus({ connected: true }).setupAlert);
  });
  test('fixed problems lose their seen mark, so they show "!" if they come back', () => {
    const seen = new Set(['x', 'gone', reviewSeenId('a#1'), reviewSeenId('old#9')]);
    assertEqual([...pruneSeen(seen, [card('x')], [{ id: 'a#1' }])].sort(), ['review:a#1', 'x']);
  });
});

group('Phase 4: switches (11.3, 8.7, 8.11)', () => {
  test('switches start with sound off and survive bad saved values', () => {
    assertEqual(readSwitches(null), DEFAULT_SWITCHES);
    assertEqual(DEFAULT_SWITCHES.sound, false);
    assertEqual(readSwitches({ sound: true, volume: 140 }), { sound: true, volume: 100 });
    assertEqual(readSwitches({ sound: 'yes', volume: 'loud' }), DEFAULT_SWITCHES);
    assertEqual(readSwitches(JSON.parse(JSON.stringify({ sound: true, volume: 35 }))), { sound: true, volume: 35 }, 'a reload reads the same');
  });
  test('Pause Rotation pauses for Pause Length, and a second tap resumes early', () => {
    const now = 1_000_000;
    const until = togglePause(0, 50, now);
    assertEqual(pauseLeft(until, now), 50 * 60 * 1000);
    assertEqual(pauseLeft(until, now + 50 * 60 * 1000), 0, 'ends on its own');
    assertEqual(togglePause(until, 50, now + 1000), 0, 'tap again to resume');
    assertEqual(pauseLeft(undefined, now), 0);
  });
  test('time left reads plainly', () => {
    assertEqual(formatLeft(49 * 60 * 1000 + 1), '50 min');
    assertEqual(formatLeft(80 * 60 * 1000), '1 h 20 min');
    assertEqual(formatLeft(120 * 60 * 1000), '2 h');
  });
  test('first seen: a fresh kiosk marks every book old; later books get the time', () => {
    const first = recordFirstSeen(null, ['a', 'b'], 500);
    assertEqual(first, { a: 0, b: 0 });
    const later = recordFirstSeen(first, ['a', 'b', 'c'], 900);
    assertEqual(later, { a: 0, b: 0, c: 900 });
    assertEqual(recordFirstSeen(later, ['a', 'c'], 999), later, 'existing times never change');
  });
  test('Clear New Ribbons marks every current book old', () => {
    assertEqual(clearNewRibbons({ a: 5, b: 0, gone: 7 }, ['a', 'c']), { a: 0, b: 0, gone: 7, c: 0 });
  });
  test('the sheet key is shortened in Setup', () => {
    assertEqual(shortKey('2PACX-1vSFL2xQUFn1B3bNvkrv0k56UpUkUE2tI_fCtJ5dGxxiZPD1kidXhMOY21c-tmoyxUfAk9sqREXTj-g5'), '2PACX-1vSF...j-g5');
    assertEqual(shortKey(null), '');
  });
});

group('Phase 4: Check connections (6.5)', () => {
  const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => '' });
  const fail = (status) => ({ ok: false, status, json: async () => ({}), text: async () => '' });
  const routes = (map) => async (url) => {
    for (const [part, value] of Object.entries(map)) if (url.includes(part)) { if (value instanceof Error) throw value; return value; }
    throw new Error('offline');
  };
  const byId = (list) => Object.fromEntries(list.map((r) => [r.id, r.status]));

  test('each source is Working, Blocked, Busy or sends blank covers', async () => {
    const results = await checkConnections({
      key: 'KEY',
      fetchRaw: routes({
        'output=csv': ok({}),
        'openlibrary.org/search': ok({ docs: [{ cover_i: 5 }] }),
        'wikipedia.org': ok({ query: { pages: { 1: { original: { source: 'wiki.jpg' } } } } }),
        'itunes.apple.com': ok({ results: [{ artworkUrl100: 'art/100x100.jpg' }] }),
        googleapis: fail(429),
      }),
      imageSize: async (url) => ({ 'https://covers.openlibrary.org/b/id/5-L.jpg': { width: 79, height: 79 }, 'wiki.jpg': { width: 400, height: 600 } }[url] ?? null),
    });
    assertEqual(byId(results), {
      sheet: 'working', openLibrary: 'working', openLibraryCovers: 'placeholder', wikipedia: 'working', itunes: 'blocked', googleBooks: 'busy',
    });
  });
  test('no sheet connected, and everything offline', async () => {
    const results = await checkConnections({ key: null, fetchRaw: routes({}), imageSize: async () => null });
    assertEqual(byId(results), {
      sheet: 'skipped', openLibrary: 'blocked', openLibraryCovers: 'skipped', wikipedia: 'blocked', itunes: 'blocked', googleBooks: 'blocked',
    });
  });
  test('every result has wording, with no em dashes in the panel', () => {
    for (const status of ['checking', 'working', 'blocked', 'busy', 'placeholder', 'skipped']) assert(STRINGS.panel.setupPage.status[status]);
    const walk = (v) => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String(v(1, 2))] : Object.values(v).flatMap(walk));
    for (const text of walk(STRINGS.panel)) assert(!text.includes('—'), text);
  });
});
