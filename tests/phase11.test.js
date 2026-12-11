// Phase 11: Novels in Verse, New to SGMS, Author Spotlight and Monthly Read (Brad 2026-12-11).
import { group, test, assert, assertEqual } from './harness.js';
import {
  parseBooks, GENRES, NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ, specialTabFromName, isMarked,
} from '../js/books.js';
import { buildPools, byAuthor, visibleTabs, NEW_POOL, NEW_PINNED, SLOT_COUNT } from '../js/shelf.js';
import { composeGenre, planRefresh } from '../js/rotation.js';
import { parseSettings, defaultSettings } from '../js/settings.js';
import { sceneForTab, sceneById } from '../js/themes.js';
import { parseCsv } from '../js/csv.js';
import { STRINGS } from '../js/strings.js';

const text = (url) => fetch(url, { cache: 'no-store' }).then((r) => r.text());
const book = (n, extra = {}) => ({
  key: `b${n}`, row: n + 1, title: `Book ${n}`, author: 'Some Author', status: 'Shelf Only', genres: ['Humor'], ...extra,
});

group('Phase 11: the new tabs', () => {
  test('Novels in Verse is a genre; the other three are tabs of their own, at the end of the default order', () => {
    assert(GENRES.includes('Novels in Verse'));
    assertEqual(defaultSettings().tabOrder.slice(-4), ['Novels in Verse', NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ]);
    assertEqual(['new to sgms', 'Monthly Special', 'author spotlight', 'Horror'].map(specialTabFromName),
      [NEW_TO_SGMS, MONTHLY_READ, AUTHOR_SPOTLIGHT, null]);
  });
  test('each new tab has its own room', () => {
    for (const tab of ['Novels in Verse', NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ]) {
      assert(sceneForTab(tab).id.startsWith('room-'), tab);
    }
    assert(sceneById('room-author-spotlight').nameplate, 'the easel board for the author\'s name');
    assertEqual(STRINGS.scene.meetTheAuthor, 'Meet the Author');
  });
});

group('Phase 11: New to SGMS', () => {
  const books = Array.from({ length: 25 }, (_, i) => book(i));
  const pools = buildPools(books);
  test('the 18 newest books (lowest rows), newest first; the 6 newest are pinned', () => {
    const newest = pools.G.get(NEW_TO_SGMS);
    assertEqual([newest.length, newest[0].key, newest[17].key], [NEW_POOL, 'b24', 'b7']);
    assertEqual([...pools.pinned.get(NEW_TO_SGMS)], ['b24', 'b23', 'b22', 'b21', 'b20', 'b19']);
    assertEqual(NEW_PINNED, 6);
  });
  test('the 6 newest are always on the shelf, even when the shelf was full of older books', () => {
    const pinned = pools.pinned.get(NEW_TO_SGMS);
    const older = ['b7', 'b8', 'b9', 'b10', 'b11', 'b12', 'b13', 'b14', 'b15'];
    const slots = composeGenre({ previous: older, books: pools.G.get(NEW_TO_SGMS), pinned, lastShown: {}, now: 0, rng: () => 0.3 });
    assertEqual(slots.length, SLOT_COUNT);
    for (const k of pinned) assert(slots.includes(k), k);
    assertEqual(new Set(slots).size, SLOT_COUNT);
  });
  test('Shelf Refresh only swaps the 3 rotating spots', () => {
    const pinned = pools.pinned.get(NEW_TO_SGMS);
    const slots = composeGenre({ previous: null, books: pools.G.get(NEW_TO_SGMS), pinned, lastShown: {}, now: 0, rng: () => 0.5 });
    const swaps = planRefresh(NEW_TO_SGMS, { slots, pools, count: 9, lastShown: {}, now: 0, rng: () => 0.5 });
    assertEqual(swaps.length, 3);
    assert(swaps.every((w) => !pinned.has(w.left)), 'a pinned book left');
  });
  test('hidden books are never new', () => {
    const p = buildPools([book(1), book(2, { status: 'Hidden' })]);
    assertEqual(p.G.get(NEW_TO_SGMS).map((b) => b.key), ['b1']);
  });
});

group('Phase 11: Author Spotlight', () => {
  test('matches the whole name, a surname typed alone, and one author in a shared cell', () => {
    assert(byAuthor('Kwame Alexander', 'Kwame Alexander'));
    assert(byAuthor('kwame alexander', 'Kwame  Alexander'));
    assert(byAuthor('Mealer', 'William Kamkwamba, Bryan Mealer'));
    assert(byAuthor('Bryan Mealer', 'William Kamkwamba & Bryan Mealer'));
    assert(!byAuthor('Kwame Alexander', 'Lloyd Alexander'));
    assert(!byAuthor('', 'Kwame Alexander'));
  });
  test('no name typed: the tab is empty, so it does not show', () => {
    const books = [book(1, { author: 'Kwame Alexander' })];
    assertEqual(buildPools(books).G.get(AUTHOR_SPOTLIGHT).length, 0);
    const pools = buildPools(books, { authorSpotlight: 'Kwame Alexander' });
    assertEqual(pools.G.get(AUTHOR_SPOTLIGHT).length, 1);
    const order = defaultSettings().tabOrder;
    assert(visibleTabs(order, pools).includes(AUTHOR_SPOTLIGHT));
    assert(!visibleTabs(order, buildPools(books)).includes(AUTHOR_SPOTLIGHT));
  });
});

group('Phase 11: Monthly Read and the demo sheet', () => {
  test('Yes (or a tick, X or TRUE) marks a book', () => {
    assertEqual(['Yes', 'yes', 'X', 'TRUE', '✓', '', 'No'].map(isMarked), [true, true, true, true, true, false, false]);
  });
  test('the demo sheet fills every new tab', async () => {
    const { settings } = parseSettings(parseCsv(await text('./demo/settings.csv')));
    const { books } = parseBooks(parseCsv(await text('./demo/books.csv')));
    assertEqual(settings.authorSpotlight, 'Kwame Alexander');
    const pools = buildPools(books.filter((b) => b.state === 'ok'), { authorSpotlight: settings.authorSpotlight });
    assertEqual(pools.G.get(AUTHOR_SPOTLIGHT).map((b) => b.title), ['The Crossover', 'Booked']);
    assertEqual(pools.G.get(MONTHLY_READ).length, 4);
    assertEqual(pools.G.get('Novels in Verse').length, 3);
    assertEqual(settings.tabOrder.slice(-4), ['Novels in Verse', NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ]);
  });
});
