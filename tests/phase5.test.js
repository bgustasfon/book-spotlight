import { group, test, assert, assertEqual } from './harness.js';
import { SPOTLIGHT, SLOT_COUNT, seededRandom } from '../js/shelf.js';
import { GENRES } from '../js/books.js';
import {
  fairWeight, weightedPick, fillShelf, composeSpotlight, composeGenre, periodId, surpriseFor,
  canRefresh, refreshDue, refreshCount, planRefresh, isNew, ribbonFor, recommend, REFRESH_SETTLE_MS,
} from '../js/rotation.js';

const HOUR = 3600 * 1000;
const MIN = 60 * 1000;
// A fake clock: 9:00 local time on a school day.
const T0 = new Date(2026, 11, 9, 9, 0, 0).getTime();

let n = 0;
const book = (status, genres = ['Real Life']) => {
  n += 1;
  return { key: `b${n}`, title: `Book ${n}`, author: 'A', status, genres };
};
function pools({ s = 0, o = 0, genre = 'Real Life' } = {}) {
  const S = Array.from({ length: s }, () => book('Spotlight + Shelf', [genre]));
  const O = Array.from({ length: o }, () => book('Shelf Only', [genre]));
  const G = new Map(GENRES.map((g) => [g, [...S, ...O].filter((b) => b.genres.includes(g))]));
  return { S, O, G };
}
const keys = (list) => list.map((b) => b.key);

group('Phase 5: fairness (8.6)', () => {
  test('weight is 1 + hours since shown, up to 24; never shown gets the most', () => {
    assertEqual(fairWeight('x', {}, T0), 25);
    assertEqual(fairWeight('x', { x: T0 - 3 * HOUR }, T0), 4);
    assertEqual(fairWeight('x', { x: T0 - 100 * HOUR }, T0), 25);
    assertEqual(fairWeight('x', { x: T0 }, T0), 1);
  });
  test('a book just shown is picked far less often than one not shown for a day', () => {
    const a = { key: 'a' };
    const b = { key: 'b' };
    const rng = seededRandom(7);
    let picksA = 0;
    for (let i = 0; i < 2000; i += 1) if (weightedPick([a, b], { lastShown: { a: T0, b: T0 - 48 * HOUR }, now: T0, rng }) === a) picksA += 1;
    assert(picksA > 40 && picksA < 160, `about 1 in 26 (got ${picksA} of 2000)`);
  });
  test('fillShelf keeps books in their slots and fills gaps in order', () => {
    const p = pools({ s: 5 });
    const slots = fillShelf({ previous: [p.S[0].key, null, p.S[1].key], keepable: new Set(keys(p.S)), fillFrom: p.S, rng: seededRandom(1) });
    assertEqual([slots[0], slots[2]], [p.S[0].key, p.S[1].key]);
    assertEqual(slots.filter(Boolean).length, 5);
    assertEqual(slots.slice(5), [null, null, null, null]);
  });
});

group('Phase 5: shelf composition (8.2, 8.3)', () => {
  test('Spotlight: S fills it, the surprise pick takes its slot, Shelf Only books do not fill it', () => {
    const p = pools({ s: 12, o: 3 });
    const surprise = { period: 'x', key: p.O[0].key, slot: 4 };
    const slots = composeSpotlight({ previous: null, pools: p, surprise, rng: seededRandom(3) });
    assertEqual(slots[4], p.O[0].key);
    assertEqual(slots.filter((k) => keys(p.O).includes(k)), [p.O[0].key], 'only the pick is Shelf Only');
    assertEqual(slots.filter(Boolean).length, SLOT_COUNT);
  });
  test('a Shelf Only book brought in by Shelf Refresh stays through a sync', () => {
    const p = pools({ s: 10, o: 2 });
    const previous = composeSpotlight({ previous: null, pools: p, rng: seededRandom(4) });
    previous[2] = p.O[1].key;
    const again = composeSpotlight({ previous, pools: p, rng: seededRandom(5) });
    assertEqual(again, previous);
  });
  test("last period's pick leaves when a new pick arrives", () => {
    const p = pools({ s: 10, o: 2 });
    const old = { period: 'a', key: p.O[0].key, slot: 1 };
    const first = composeSpotlight({ previous: null, pools: p, surprise: old, rng: seededRandom(6) });
    const next = { period: 'b', key: p.O[1].key, slot: 6 };
    const second = composeSpotlight({ previous: first, pools: p, surprise: next, drop: [old.key], rng: seededRandom(6) });
    assert(!second.includes(old.key), 'old pick gone');
    assertEqual(second[6], p.O[1].key);
    assertEqual(second.filter(Boolean).length, SLOT_COUNT, 'its slot refilled from S');
  });
  test('genre tabs fill from their genre only', () => {
    const p = pools({ s: 3, o: 3, genre: 'Sci-Fi' });
    const slots = composeGenre({ previous: null, books: p.G.get('Sci-Fi'), rng: seededRandom(1) });
    assertEqual(slots.filter(Boolean).length, 6);
  });
});

group('Phase 5: surprise picks (8.4)', () => {
  const base = { enabled: true, everyMin: 50, chance: 100 };
  test('periods line up with local midnight', () => {
    assertEqual(periodId(new Date(2026, 11, 9, 0, 0).getTime(), 50), '2026-12-09#0');
    assertEqual(periodId(new Date(2026, 11, 9, 0, 49).getTime(), 50), '2026-12-09#0');
    assertEqual(periodId(new Date(2026, 11, 9, 0, 50).getTime(), 50), '2026-12-09#1');
    assertEqual(periodId(new Date(2026, 11, 9, 8, 20).getTime(), 50), '2026-12-09#10');
    assertEqual(periodId(new Date(2026, 11, 10, 0, 5).getTime(), 50), '2026-12-10#0', 'starts again each day');
  });
  test('the pick never changes mid-period', () => {
    const { O } = pools({ o: 6 });
    const rng = seededRandom(11);
    const start = new Date(2026, 11, 9, 8, 20).getTime(); // a 50-minute period runs 8:20 to 9:10
    const first = surpriseFor(null, { ...base, O, now: start, rng });
    assert(first.key && first.slot >= 0 && first.slot < 9);
    for (let m = 1; m < 50; m += 7) assertEqual(surpriseFor(first, { ...base, O, now: start + m * MIN, rng }), first);
    const next = surpriseFor(first, { ...base, O, now: start + 50 * MIN, rng });
    assert(next.period !== first.period);
    assert(next.key !== first.key, "never the previous period's pick");
  });
  test('the chance roll can leave a period without a pick', () => {
    const { O } = pools({ o: 3 });
    const none = surpriseFor(null, { ...base, chance: 0, O, now: T0, rng: seededRandom(1) });
    assertEqual([none.key, none.slot], [null, null]);
    assertEqual(surpriseFor(none, { ...base, chance: 100, O, now: T0 + MIN, rng: seededRandom(1) }), none, 'no second roll in the same period');
  });
  test('off when Surprise Picks is FALSE or there are no Shelf Only books', () => {
    assertEqual(surpriseFor(null, { ...base, enabled: false, O: pools({ o: 2 }).O, now: T0 }), null);
    assertEqual(surpriseFor(null, { ...base, O: [], now: T0 }), null);
  });
  test('Pause Rotation freezes the pick even when the period ends', () => {
    const { O } = pools({ o: 4 });
    const first = surpriseFor(null, { ...base, O, now: T0, rng: seededRandom(2) });
    assertEqual(surpriseFor(first, { ...base, O, now: T0 + 3 * HOUR, paused: true }), first);
  });
  test('if the pick leaves the sheet mid-period, another is chosen without a new roll', () => {
    const { O } = pools({ o: 4 });
    const first = surpriseFor(null, { ...base, O, now: T0, rng: seededRandom(2) });
    const rest = O.filter((b) => b.key !== first.key);
    const again = surpriseFor(first, { ...base, chance: 0, O: rest, now: T0 + MIN, rng: seededRandom(3) });
    assert(again.key && again.key !== first.key && again.period === first.period);
  });
});

group('Phase 5: Shelf Refresh (8.5)', () => {
  test('with exactly 9 Spotlight + Shelf books and some Shelf Only books, the Spotlight page still refreshes', () => {
    const p = pools({ s: 9, o: 3 });
    const slots = keys(p.S);
    assert(canRefresh(SPOTLIGHT, { pools: p, slots }));
    const swaps = planRefresh(SPOTLIGHT, { slots, pools: p, count: 2, rng: seededRandom(5) });
    assertEqual(swaps.length, 2);
    assert(swaps.every((w) => keys(p.O).includes(w.key)), 'all S are on screen, so Shelf Only books come in');
  });
  test('more than 9 S books refreshes even with no Shelf Only books; fewer than 9 never does', () => {
    const p = pools({ s: 11 });
    assert(canRefresh(SPOTLIGHT, { pools: p, slots: keys(p.S).slice(0, 9) }));
    const small = pools({ s: 8, o: 5 });
    assert(!canRefresh(SPOTLIGHT, { pools: small, slots: [...keys(small.S), null] }));
  });
  test('a genre tab with 9 or fewer books never refreshes', () => {
    const nine = pools({ s: 4, o: 5, genre: 'Sports' });
    assert(!canRefresh('Sports', { pools: nine, slots: keys(nine.G.get('Sports')) }));
    const ten = pools({ s: 4, o: 6, genre: 'Sports' });
    assert(canRefresh('Sports', { pools: ten, slots: keys(ten.G.get('Sports')).slice(0, 9) }));
  });
  test('the surprise pick and the last closed book are never swapped out', () => {
    const p = pools({ s: 20, o: 5 });
    const slots = keys(p.S).slice(0, 8);
    slots.splice(3, 0, p.O[0].key);
    for (let seed = 1; seed < 40; seed += 1) {
      const swaps = planRefresh(SPOTLIGHT, {
        slots, pools: p, count: 9, surpriseKey: p.O[0].key, lastClosedKey: slots[5], rng: seededRandom(seed),
      });
      assert(swaps.every((w) => w.slot !== 3 && w.slot !== 5), `seed ${seed}`);
      assert(swaps.every((w) => w.key !== p.O[0].key && !slots.includes(w.key)), 'only books not on screen come in');
      assertEqual(new Set(swaps.map((w) => w.key)).size, swaps.length, 'no book comes in twice');
    }
  });
  test('Spotlight swaps come mostly from S (about 85%)', () => {
    const p = pools({ s: 60, o: 60 });
    const slots = keys(p.S).slice(0, 9);
    let fromO = 0;
    let total = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      for (const w of planRefresh(SPOTLIGHT, { slots, pools: p, count: 4, rng: seededRandom(seed) })) {
        total += 1;
        if (keys(p.O).includes(w.key)) fromO += 1;
      }
    }
    const share = fromO / total;
    assert(share > 0.1 && share < 0.2, `Shelf Only share ${share.toFixed(2)}`);
  });
  test('Books Refreshed: Exact, or Random up to', () => {
    assertEqual(refreshCount(4, 'Exact'), 4);
    const rng = seededRandom(9);
    const seen = new Set(Array.from({ length: 200 }, () => refreshCount(4, 'Random up to', rng)));
    assertEqual([...seen].sort(), [1, 2, 3, 4]);
  });
  test('timing: every Shelf Refresh Every minutes, never with a book or the panel open, or while paused', () => {
    const due = (o) => refreshDue({ now: T0 + 15 * MIN, lastRefreshAt: T0, everyMin: 15, bookOpen: false, panelOpen: false, ...o });
    assert(due({}));
    assert(!due({ now: T0 + 14 * MIN }), 'not yet');
    assert(!due({ bookOpen: true }));
    assert(!due({ panelOpen: true }));
    assert(!due({ pauseUntil: T0 + 20 * MIN }), 'paused');
  });
  test('opening and closing books repeatedly delays the refresh', () => {
    // Due at 9:15. A book is open from 9:14 to 9:16, then another from 9:16:10 to 9:16:30.
    const at = (h, m, s = 0) => new Date(2026, 11, 9, h, m, s).getTime();
    const due = (now, bookOpen, lastClosedAt) => refreshDue({ now, lastRefreshAt: T0, everyMin: 15, bookOpen, panelOpen: false, lastClosedAt });
    assert(!due(at(9, 15), true, 0), 'book open when due');
    assert(!due(at(9, 16, 5), false, at(9, 16)), 'waits 15 seconds after the close');
    assert(!due(at(9, 16, 20), true, at(9, 16)), 'another book opened during the wait');
    assert(!due(at(9, 16, 40), false, at(9, 16, 30)), 'the wait starts over after that close');
    assert(due(at(9, 16, 30) + REFRESH_SETTLE_MS, false, at(9, 16, 30)), 'then it runs');
  });
});

group('Phase 5: ribbons (8.4, 8.11)', () => {
  test('New for New Ribbon Days after first seen; old books (time 0) never', () => {
    const seen = { a: T0 - 6 * 24 * HOUR, b: T0 - 8 * 24 * HOUR, c: 0 };
    assertEqual([isNew('a', seen, 7, T0), isNew('b', seen, 7, T0), isNew('c', seen, 7, T0), isNew('d', seen, 7, T0)], [true, false, false, false]);
  });
  test('the Surprise Pick ribbon wins over New', () => {
    const opts = { surpriseKey: 'a', firstSeen: { a: T0, b: T0 }, newRibbonDays: 7, now: T0 };
    assertEqual([ribbonFor('a', opts), ribbonFor('b', opts), ribbonFor('z', opts)], ['surprise', 'new', null]);
  });
});

group('Phase 5: recommendations (8.9)', () => {
  const open = book('Shelf Only', ['Sci-Fi']);
  const onShelf = [book('Shelf Only', ['Sci-Fi']), book('Shelf Only', ['Sci-Fi'])];
  const offShelf = [book('Shelf Only', ['Sci-Fi', 'Sports']), book('Shelf Only', ['Sci-Fi']), book('Shelf Only', ['Sci-Fi']), book('Shelf Only', ['Sci-Fi'])];
  const other = book('Shelf Only', ['Sports']);
  const visible = [open, ...onShelf, ...offShelf, other];
  const onScreen = new Set(keys([open, ...onShelf]));

  test('prefer books not on screen, up to 3, sharing a genre, never the open book', () => {
    const recs = recommend(open, visible, { onScreen, rng: seededRandom(1) });
    assertEqual(recs.length, 3);
    assert(recs.every((r) => keys(offShelf).includes(r.key)));
  });
  test('fewer than 2 off screen: top up from books on screen', () => {
    const recs = recommend(open, [open, ...onShelf, offShelf[0], other], { onScreen, rng: seededRandom(1) });
    assertEqual(recs[0].key, offShelf[0].key);
    assertEqual(recs.length, 3);
  });
  test('no matching books: no strip', () => {
    assertEqual(recommend(other, [other, open], { onScreen }).length, 0);
  });
});
