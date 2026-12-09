import { group, test, assert, assertEqual } from './harness.js';
import { parseCsv } from '../js/csv.js';
import { parseBooks, GENRES } from '../js/books.js';
import { parseSettings } from '../js/settings.js';
import {
  SPOTLIGHT, SLOT_COUNT, buildPools, candidatesFor, visibleTabs, fillSlots, sayingsFor, seededRandom,
} from '../js/shelf.js';
import { SLOTS } from '../js/config.js';
import { STRINGS } from '../js/strings.js';
import { renderGrid } from '../js/ui/stage.js';
import { emptySpotAction, sayingSize } from '../js/ui/emptySpots.js';
import { createViewState, TEXT_SCALE } from '../js/ui/openBook.js';
import { createIdleTimer, minutes } from '../js/idle.js';
import { clothFor, titleSize, CLOTH } from '../js/ui/covers.js';
import { SCENES, sceneForTab } from '../js/themes.js';

const HEADER = ['Title (required)', 'Author (required)', 'Genres (required, up to 3)', 'Status (required)'];
const books = (...rows) => parseBooks([HEADER, ...rows]).books;
const keys = (list) => list.map((b) => b.key);
const DEFAULT_ORDER = [SPOTLIGHT, ...GENRES];

const text = async (path) => (await fetch(path, { cache: 'no-store' })).text();
const demo = async () => {
  const b = parseBooks(parseCsv(await text('./demo/books.csv')));
  const s = parseSettings(parseCsv(await text('./demo/settings.csv')));
  return { books: b.books, settings: s.settings };
};

// Fake setTimeout/clearTimeout driven by advance(ms).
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

group('Shelf pools (SPEC 8.1)', () => {
  const list = books(
    ['A', 'X', 'Sci-Fi', 'Spotlight + Shelf'],
    ['B', 'X', 'Sci-Fi, Sports', 'Shelf Only'],
    ['C', 'X', '', 'Spotlight + Shelf'],
    ['D', 'X', 'Sports', 'Hidden'],
  );
  const pools = buildPools(list);

  test('S holds Spotlight + Shelf books, O holds Shelf Only books', () => {
    assertEqual(pools.S.map((b) => b.title), ['A', 'C']);
    assertEqual(pools.O.map((b) => b.title), ['B']);
  });
  test('G(genre) holds S and O books with that genre, never Hidden ones', () => {
    assertEqual(pools.G.get('Sci-Fi').map((b) => b.title), ['A', 'B']);
    assertEqual(pools.G.get('Sports').map((b) => b.title), ['B']);
  });
  test('a Spotlight + Shelf book with no genre is on the Spotlight page only (4.3)', () => {
    assert(pools.S.some((b) => b.title === 'C'), 'C should be in S');
    assert(GENRES.every((g) => !pools.G.get(g).some((b) => b.title === 'C')), 'C should be in no genre');
  });
  test('the Spotlight page draws only from S, never Shelf Only (8.2)', () => {
    assertEqual(candidatesFor(SPOTLIGHT, pools).map((b) => b.title), ['A', 'C']);
  });
});

group('Bottom bar tabs (SPEC 7.3)', () => {
  const pools = buildPools(books(['A', 'X', 'Sports', 'Shelf Only'], ['B', 'X', 'Sci-Fi', 'Shelf Only']));

  test('Spotlight comes first, then only genres with a visible book', () => {
    assertEqual(visibleTabs(DEFAULT_ORDER, pools), [SPOTLIGHT, 'Sci-Fi', 'Sports']);
  });
  test('genres follow the sheet\'s Tab Order', () => {
    const order = [SPOTLIGHT, 'Sports', 'Realistic Fiction', 'Sci-Fi', ...GENRES.filter((g) => !['Sports', 'Realistic Fiction', 'Sci-Fi'].includes(g))];
    assertEqual(visibleTabs(order, pools), [SPOTLIGHT, 'Sports', 'Sci-Fi']);
  });
  test('Spotlight still shows when there are no books at all', () => {
    assertEqual(visibleTabs(DEFAULT_ORDER, buildPools([])), [SPOTLIGHT]);
  });
});

group('Filling slots (SPEC 8.2, 8.3)', () => {
  const many = books(...Array.from({ length: 14 }, (_, i) => [`Book ${i}`, 'X', 'Sci-Fi', 'Spotlight + Shelf']));

  test('never more than nine books, never a repeat, only allowed books', () => {
    const slots = fillSlots(null, many, seededRandom(3));
    assertEqual(slots.length, SLOT_COUNT);
    assertEqual(new Set(slots).size, 9);
    assert(slots.every((k) => keys(many).includes(k)), 'every slot holds an allowed book');
  });
  test('fewer than nine books leave empty spots at the end', () => {
    const slots = fillSlots(null, many.slice(0, 4), seededRandom(1));
    assertEqual(slots.slice(4), [null, null, null, null, null]);
    assertEqual(slots.slice(0, 4).filter(Boolean).length, 4);
  });
  test('the same seed gives the same shelf', () => {
    assertEqual(fillSlots(null, many, seededRandom(7)), fillSlots(null, many, seededRandom(7)));
  });
  test('after a sync, books still allowed keep their exact slot', () => {
    const before = fillSlots(null, many.slice(0, 9), seededRandom(2));
    const after = fillSlots(before, many.slice(0, 9), seededRandom(99));
    assertEqual(after, before);
  });
  test('a removed book leaves a gap where it was; others do not move', () => {
    const before = fillSlots(null, many.slice(0, 6), seededRandom(2));
    const gone = before[2];
    const after = fillSlots(before, many.slice(0, 6).filter((b) => b.key !== gone));
    assertEqual(after[2], null);
    assertEqual(after.filter((k, i) => i !== 2), before.filter((k, i) => i !== 2));
  });
  test('a new book fills the earliest gap', () => {
    const before = [null, many[1].key, null, many[3].key, null, null, null, null, null];
    const after = fillSlots(before, [many[1], many[3], many[8]]);
    assertEqual(after[0], many[8].key);
    assertEqual([after[1], after[3]], [many[1].key, many[3].key]);
  });
});

group('Demo shelves (Phase 2 done-when)', () => {
  test('every genre tab shows only books with that genre', async () => {
    const { books: list } = await demo();
    const pools = buildPools(list);
    for (const genre of GENRES) {
      const byKey = new Map(list.map((b) => [b.key, b]));
      const slots = fillSlots(null, candidatesFor(genre, pools), seededRandom(5));
      for (const key of slots.filter(Boolean)) {
        assert(byKey.get(key).genres.includes(genre), `${byKey.get(key).title} is on the ${genre} tab without that genre`);
      }
    }
  });
  test('the demo Spotlight page shows only Spotlight + Shelf books', async () => {
    const { books: list } = await demo();
    const pools = buildPools(list);
    const byKey = new Map(list.map((b) => [b.key, b]));
    const slots = fillSlots(null, candidatesFor(SPOTLIGHT, pools), seededRandom(5));
    assert(slots.filter(Boolean).every((k) => byKey.get(k).status === 'Spotlight + Shelf'), 'only S books');
  });
  test('a genre whose only book is removed disappears from the bar', async () => {
    const { books: list, settings } = await demo();
    const noSports = list.filter((b) => !b.genres.includes('Sports'));
    assert(visibleTabs(settings.tabOrder, buildPools(list)).includes('Sports'), 'Sports shows with its books');
    assert(!visibleTabs(settings.tabOrder, buildPools(noSports)).includes('Sports'), 'Sports hides without them');
  });
  test('every shelf uses the same nine slot rectangles, so books never shift between pages', () => {
    const grid = document.createElement('div');
    renderGrid(grid, Array.from({ length: 9 }, () => document.createElement('button')));
    const placed = [...grid.children].map((c) => [c.style.left, c.style.top, c.style.width, c.style.height]);
    assertEqual(placed, SLOTS.map((s) => [`${s.x}px`, `${s.y}px`, `${s.width}px`, `${s.height}px`]));
  });
});

group('Empty spot sayings (SPEC 8.10)', () => {
  const defaults = STRINGS.sayings;
  test('with no sayings in the sheet, rooms alternate Coming Soon and More to Come', () => {
    assertEqual(sayingsFor(3, { shelf: 'Sci-Fi', defaults }), ['Coming Soon', 'More to Come', 'Coming Soon']);
  });
  test('the Sports room says Next Season', () => {
    assertEqual(sayingsFor(2, { shelf: 'Sports', defaults }), ['Next Season', 'Next Season']);
  });
  test('Rotate cycles through the filled sayings, skipping blanks', () => {
    const custom = ['Spooky reads soon!', '', 'Ask the librarian', '', ''];
    assertEqual(sayingsFor(3, { custom, mode: 'Rotate', shelf: SPOTLIGHT, defaults }),
      ['Spooky reads soon!', 'Ask the librarian', 'Spooky reads soon!']);
  });
  test('Single uses the first filled saying everywhere, Sports included', () => {
    const custom = ['', 'Back soon', 'Other', '', ''];
    assertEqual(sayingsFor(2, { custom, mode: 'Single', shelf: 'Sports', defaults }), ['Back soon', 'Back soon']);
  });
  test('longer sayings get a smaller size', () => {
    assert(sayingSize('Coming Soon') > sayingSize('Ask the librarian about it'), 'smaller for long sayings');
  });
});

group('Empty spot taps (SPEC 8.10)', () => {
  test('the first tap flies the paper airplane', () => {
    assertEqual(emptySpotAction({ now: 1000, lastAnim: null, cooldownMin: 5, reduced: false }), 'fly');
  });
  test('during the cooldown a tap only wiggles, on any card', () => {
    assertEqual(emptySpotAction({ now: minutes(4), lastAnim: 1, cooldownMin: 5, reduced: false }), 'wiggle');
  });
  test('after the cooldown the airplane flies again', () => {
    assertEqual(emptySpotAction({ now: minutes(5) + 2, lastAnim: 1, cooldownMin: 5, reduced: false }), 'fly');
  });
  test('Reduced Motion never flies the airplane', () => {
    assertEqual(emptySpotAction({ now: 1000, lastAnim: null, cooldownMin: 5, reduced: true }), 'wiggle');
  });
});

group('Open book view (SPEC 7.4, 14)', () => {
  test('a second open while one book is opening or open is ignored', () => {
    const v = createViewState();
    assert(v.tryOpen(), 'first open works');
    assert(!v.tryOpen(), 'second open while opening is ignored');
    v.opened();
    assert(!v.tryOpen(), 'open while open is ignored');
  });
  test('closing only works once the book is fully open, and only once', () => {
    const v = createViewState();
    assert(!v.tryClose(), 'nothing to close');
    v.tryOpen();
    assert(!v.tryClose(), 'cannot close mid-opening');
    v.opened();
    assert(v.tryClose(), 'close works when open');
    assert(!v.tryClose(), 'second close is ignored');
    assert(!v.tryOpen(), 'cannot open while closing');
    v.closed();
    assert(v.tryOpen(), 'can open again after closing');
  });
  test('Text Size scales are Normal 1.0, Large 1.2, Extra Large 1.4', () => {
    assertEqual([TEXT_SCALE.Normal, TEXT_SCALE.Large, TEXT_SCALE['Extra Large']], [1, 1.2, 1.4]);
  });
});

group('Idle timers (SPEC 8.8)', () => {
  test('fires once after the set time with no input', () => {
    const t = fakeTimers();
    let fired = 0;
    const idle = createIdleTimer({ getMs: () => minutes(2), onIdle: () => { fired += 1; }, timers: t });
    idle.poke();
    t.advance(minutes(2) - 1);
    assertEqual(fired, 0);
    t.advance(1);
    assertEqual(fired, 1);
    t.advance(minutes(10));
    assertEqual(fired, 1);
  });
  test('every input starts the count again', () => {
    const t = fakeTimers();
    let fired = 0;
    const idle = createIdleTimer({ getMs: () => 1000, onIdle: () => { fired += 1; }, timers: t });
    idle.poke();
    for (let i = 0; i < 5; i += 1) { t.advance(900); idle.poke(); }
    assertEqual(fired, 0);
    t.advance(1000);
    assertEqual(fired, 1);
  });
  test('stop cancels it, and a changed setting is used on the next input', () => {
    const t = fakeTimers();
    let fired = 0;
    let ms = 1000;
    const idle = createIdleTimer({ getMs: () => ms, onIdle: () => { fired += 1; }, timers: t });
    idle.poke();
    idle.stop();
    t.advance(5000);
    assertEqual(fired, 0);
    ms = 3000;
    idle.poke();
    t.advance(2999);
    assertEqual(fired, 0);
    t.advance(1);
    assertEqual(fired, 1);
  });
});

group('Stand-in covers and scenes (SPEC 6.3, 9.4)', () => {
  test('a title always gets the same cloth colour, whatever its capitals', () => {
    assertEqual(clothFor('Wonder'), clothFor('WONDER'));
    assert(CLOTH.includes(clothFor('Hatchet')), 'colour comes from the cloth list');
  });
  test('long titles get smaller lettering, and one long word still fits', () => {
    assert(titleSize('Smile') > titleSize('I Survived the Sinking of the Titanic, 1912'), 'long titles are smaller');
    assert(titleSize('Supercalifragilistic') * 0.58 * 20 <= 76.01, 'a 20-letter word fits the width');
  });
  test('every tab has a scene, and unknown tabs fall back to Spotlight', () => {
    for (const tab of DEFAULT_ORDER) assertEqual(sceneForTab(tab).tab, tab);
    assertEqual(sceneForTab('Poetry').id, 'no-theme');
    assertEqual(SCENES.filter((s) => s.kind !== 'season').length, 15);
  });
});
