// Phase 9: the paged bottom bar (SPEC 7.3).
import { group, test, assert, assertEqual } from './harness.js';
import { sceneById } from '../js/themes.js';
import { resolvePieces } from '../js/ui/scene.js';
import { barPages, pageOf } from '../js/shelf.js';
import { GENRES, parseBooks } from '../js/books.js';
import { buildCatalog, ratingSearchUrl } from '../js/catalog.js';
import { parseSettings, resolveSources, LOOKUP_SOURCES } from '../js/settings.js';
import { lookupBook, createLookups, RECHECK_MS } from '../js/lookup.js';
import { trimPromo, cleanSummary } from '../js/summaries.js';

group('Phase 9: paged bottom bar (7.3)', () => {
  test('8 or fewer genres stay on one page, with no Next page', () => {
    assertEqual(barPages(GENRES.slice(0, 8)).length, 1);
    assertEqual(barPages([]), [[]]);
  });
  test('15 genres make pages of 7, 7 and 1, in Tab Order', () => {
    const pages = barPages(GENRES);
    assertEqual(pages.map((p) => p.length), [7, 7, 1]);
    assertEqual(pages.flat(), GENRES);
  });
  test('pages fill 7 at a time in Tab Order: 9 genres are 7 + 2 (Brad 2026-12-10)', () => {
    assertEqual(barPages(GENRES.slice(0, 9)).map((p) => p.length), [7, 2]);
    assertEqual(barPages(GENRES.slice(0, 13)).map((p) => p.length), [7, 6]);
    assertEqual(barPages(GENRES.slice(0, 14).concat(['A', 'B'])).map((p) => p.length), [7, 7, 2]);
  });
  test('pageOf finds the page holding a shelf; Spotlight is on none', () => {
    const pages = barPages(GENRES);
    assertEqual([pageOf(pages, 'Sci-Fi'), pageOf(pages, 'Non-Fiction'), pageOf(pages, 'Spotlight')], [0, 1, -1]);
  });
});

// Steps 9.3 to 9.5 draw the six new rooms two at a time.
const NEW_ROOMS = ['room-romance', 'room-historical-fiction', 'room-humor', 'room-manga', 'room-dystopian', 'room-supernatural'];
const DRAWN_NEW = ['room-romance', 'room-historical-fiction', 'room-humor', 'room-manga', 'room-dystopian', 'room-supernatural'];

group('Phase 9: new genre rooms', () => {
  test('drawn rooms use Claude art; the rest keep the placeholder for now', () => {
    for (const id of NEW_ROOMS) assertEqual(sceneById(id).drawn, DRAWN_NEW.includes(id), id);
    assertEqual(resolvePieces(sceneById('room-romance')).extras.map((x) => x.name), ['lights', 'hearts']);
    assertEqual(resolvePieces(sceneById('room-historical-fiction')).extras.map((x) => x.name), ['pendulum', 'lamps']);
    assertEqual(resolvePieces(sceneById('room-humor')).extras.map((x) => x.name), ['balloons', 'jack']);
    assertEqual(resolvePieces(sceneById('room-manga')).extras.map((x) => x.name), ['petals', 'lantern']);
    assertEqual(resolvePieces(sceneById('room-dystopian')).extras.map((x) => x.name), ['light', 'vines']);
    assertEqual(resolvePieces(sceneById('room-supernatural')).extras.map((x) => x.name), ['candles', 'spirits']);
  });
  test('every piece of a drawn room exists', async () => {
    for (const id of DRAWN_NEW) {
      const p = resolvePieces(sceneById(id));
      const urls = [p.background, p.sign, ...p.surfaces, ...p.extras.map((x) => x.url)];
      for (const url of urls) {
        const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        assert(res.ok, url);
      }
    }
  });
});

group('Phase 9.7: Find Ratings', () => {
  const HEADER = ['Title (required)', 'Author (required)', 'Genres (required, up to 3)', 'Status (required)',
    'Cover Link (auto-fills if left blank)', 'Summary (auto-fills if left blank)', 'Star Rating (auto-fills if left blank)'];
  const rows = [
    ['Typed Stars', 'A', 'Horror', 'Shelf Only', '', 'Typed.', '4'],
    ['Found Stars', 'B', 'Horror', 'Shelf Only', '', 'Typed.', ''],
    ['No Stars', 'C', 'Horror', 'Shelf Only', '', 'Typed.', ''],
    ['Still Looking', 'D', 'Horror', 'Shelf Only', '', 'Typed.', ''],
    ['Hidden Book', 'E', 'Horror', 'Hidden', '', 'Typed.', ''],
  ];
  const { books } = parseBooks([HEADER, ...rows]);
  const info = { 'Found Stars': { rating: 4.2 }, 'No Stars': { rating: null }, 'Still Looking': { rating: null, incomplete: true } };
  const byKey = Object.fromEntries(books.map((b) => [b.key, info[b.title]]));
  const cat = buildCatalog(books, { getInfo: (k) => byKey[k] && { cover: '', summary: '', ...byKey[k] }, store: { approvals: new Set(), rejections: new Set() } });

  test('only shown books with no typed or found stars are listed, once their lookup is done', () => {
    assertEqual(cat.unrated.map((u) => u.book.title), ['No Stars']);
  });
  test('each one names the Star Rating cell to type into', () => {
    assertEqual(cat.unrated[0].cell, 'G4');
  });
  test('the search link is a Common Sense Media search for the title', () => {
    assertEqual(ratingSearchUrl(' Hatchet '), 'https://www.commonsensemedia.org/search/Hatchet');
    assertEqual(ratingSearchUrl('Mystery & Me'), 'https://www.commonsensemedia.org/search/Mystery%20%26%20Me');
  });
});

group('Phase 9.7: Lookup Sources card', () => {
  const card = (values, key = '') => [
    ['', 'Banner Title', 'Book Spotlight'],
    ...values.map((v, i) => ['', `Source ${i + 1}`, v]),
    ['', 'Google Books Key', key],
  ];
  test('a sheet without the card keeps every source in the usual order', () => {
    assertEqual(parseSettings([['', 'Banner Title', 'Hi']]).settings.sources, LOOKUP_SOURCES);
  });
  test('the card sets the order; blanks, repeats and unknown names are skipped', () => {
    const { settings, issues } = parseSettings(card(['Apple Books', '', 'apple books', 'Common Sense', 'Open Library'], ' AIzaTest '));
    assertEqual(settings.sources, ['Apple Books', 'Open Library']);
    assertEqual(settings.googleBooksKey, 'AIzaTest');
    assertEqual(issues.length, 0);
  });
  test('all five blank means nothing is looked up', () => {
    assertEqual(parseSettings(card(['', '', '', '', ''])).settings.sources, []);
  });
  test('iTunes is read as Apple Books', () => {
    assertEqual(resolveSources(['iTunes']), ['Apple Books']);
  });
});

group('Phase 9.7: lookups follow the source list', () => {
  const book = { key: 'hatchet|garypaulsen', title: 'Hatchet', author: 'Gary Paulsen' };
  const net = (routes) => {
    const calls = [];
    return {
      calls,
      imageSize: async () => null,
      fetchJson: async (url) => {
        calls.push(url);
        const hit = Object.entries(routes).find(([part]) => url.includes(part));
        if (!hit) throw new Error('offline');
        return hit[1];
      },
    };
  };
  const routes = {
    'search.json': { docs: [{ key: '/works/OL1W', title: 'Hatchet', author_name: ['Gary Paulsen'], ratings_average: 3, ratings_count: 50 }] },
    'OL1W.json': { description: 'From Open Library.' },
    'itunes.apple.com': { results: [{ trackName: 'Hatchet', artistName: 'Gary Paulsen', averageUserRating: 4.5, userRatingCount: 99, description: '<b>From Apple.</b>' }] },
  };
  test('the first source in the list wins each field', async () => {
    const r = await lookupBook(book, { ...net(routes), sources: ['Apple Books', 'Open Library'] });
    assertEqual([r.rating, r.summary, r.summarySource], [4.5, 'From Apple.', 'Apple Books']);
    const r2 = await lookupBook(book, { ...net(routes), sources: ['Open Library', 'Apple Books'] });
    assertEqual([r2.rating, r2.summarySource], [3, 'Open Library']);
  });
  test('a source left off the list is never asked', async () => {
    const n = net(routes);
    await lookupBook(book, { ...n, sources: ['Open Library'] });
    assert(!n.calls.some((u) => u.includes('itunes')));
    const none = net(routes);
    const r = await lookupBook(book, { ...none, sources: [] });
    assertEqual([none.calls.length, r.rating, r.incomplete], [0, null, false]);
  });
  test('the Google Books key is added to its search', async () => {
    const n = net({ 'googleapis.com': { items: [] } });
    await lookupBook(book, { ...n, sources: ['Google Books'], googleBooks: { disabled: false, key: 'K1' } });
    assert(n.calls[0].endsWith('&key=K1'), n.calls[0]);
  });
  test('changing the list looks books up again', async () => {
    let stored = {};
    const cache = { load: () => stored, save: (v) => { stored = JSON.parse(JSON.stringify(v)); } };
    let sources = ['Open Library'];
    const n = net(routes);
    const l = createLookups({ cache, ...n, pace: 0, getSources: () => ({ sources, googleKey: '' }) });
    l.request([book]);
    for (let i = 0; i < 200 && l.pending; i += 1) await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 10));
    assertEqual(l.get(book.key).rating, 3);
    sources = ['Apple Books'];
    l.request([book]);
    for (let i = 0; i < 200 && l.pending; i += 1) await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 10));
    assertEqual(l.get(book.key).rating, 4.5);
  });
});

group('Phase 9.7: newer titles (the librarian\'s list)', () => {
  const clean = (raw) => cleanSummary(trimPromo(raw));
  test('sales paragraphs and quoted blurbs are dropped, the story is kept', () => {
    const shook = '<b>A National Book Award finalist! <br /><br />"A gift!" —#1 </b><i><b>New York Times</b></i><b>-bestselling author Jason Reynolds</b><br /><br /><b>Shake\'s dream is in peril when he gets injured.  For fans of Kwame Alexander and Jason Reynolds.</b><br /><br /><b>Beautifully designed with illustrations.<br /></b><br /><b>"The greatest kids\u2019 basketball novel I\u2019ve read, hands down."  —<i>NPR</i>   <br /></b><br />Malik Page dreams of making the team.';
    assertEqual(clean(shook), "Shake's dream is in peril when he gets injured. Malik Page dreams of making the team.");
    const ghost = '<b>An instant <i>New York Times</i> bestseller!</b><br /><br /><b>From mega-bestselling author Tiffany D. Jackson comes this follow-up.</b><br /><br /><b>A murder mystery set in Savannah.</b><br /><br />*This stunning edition features sprayed edges. While supplies last!*<br /><br />Harmony takes a photo of a ghost.';
    assertEqual(clean(ghost), 'A murder mystery set in Savannah. Harmony takes a photo of a ghost.');
  });
  test('a leading "From the award-winning author X comes" is trimmed', () => {
    assertEqual(clean('From highly acclaimed, award-winning author Candace Fleming comes a thrilling look at Attu Island.'), 'A thrilling look at Attu Island.');
    assertEqual(clean('From award-winning author Rex Ogle, a mixed-format novel about three boys.'), 'A mixed-format novel about three boys.');
  });
  test('the description stops where the story ends', () => {
    const shookTail = 'Shake will have to find a way back onto the court.<br /><br /><b>Perfect for readers who love:</b><br /><b>● Sports Stories</b><br /><br />A Read Across America selection!<br /><br />"Witty and poignant." —Elizabeth Acevedo';
    assertEqual(clean(shookTail), 'Shake will have to find a way back onto the court.');
    const series = 'The Space Race was already well underway by 1969.<br /><br /><b>Ready to bust new myths? Check out more titles in the History Smashers series: The Titanic</b>';
    assertEqual(clean(series), 'The Space Race was already well underway by 1969.');
    const imprint = 'Neither side is ready for the fight.<br /><br />Scholastic Focus is the premier home of narrative nonfiction for young readers.';
    assertEqual(clean(imprint), 'Neither side is ready for the fight.');
  });
  test('sentences about the author\'s awards are dropped, the rest of the paragraph stays', () => {
    assertEqual(clean('Three boys skip school. Absent tells their stories in three voices. Printz Award Honoree Rex Ogle explores absenteeism in a compelling novel.'),
      'Three boys skip school. Absent tells their stories in three voices.');
  });
  test('ordinary summaries are left alone', () => {
    assertEqual(clean('Brian survives alone in the wilderness.'), 'Brian survives alone in the wilderness.');
    assertEqual(clean('Bestselling author? No. Just a story.'), 'Bestselling author? No. Just a story.', 'if every paragraph looks like sales text, keep it all');
  });
  test('a book with no stars is asked again after a week, keeping its summary', async () => {
    const book = { key: 'new|book', title: 'New Book', author: 'A. Writer' };
    let t = 0;
    let rated = false;
    let stored = {};
    const cache = { load: () => stored, save: (v) => { stored = JSON.parse(JSON.stringify(v)); } };
    const fetchJson = async (url) => {
      if (url.includes('itunes')) return { results: [{ trackName: 'New Book', artistName: 'A. Writer', description: rated ? 'Changed text.' : 'First text.', averageUserRating: rated ? 4 : undefined, userRatingCount: rated ? 12 : 0 }] };
      throw new Error('offline');
    };
    const l = createLookups({ cache, fetchJson, imageSize: async () => null, pace: 0, now: () => t, getSources: () => ({ sources: ['Apple Books'], googleKey: '' }) });
    const settle = async () => { for (let i = 0; i < 50; i += 1) await new Promise((r) => setTimeout(r, 0)); };
    l.request([book]); await settle();
    assertEqual([l.get(book.key).rating, l.get(book.key).summary], [null, 'First text.']);
    rated = true;
    t = RECHECK_MS - 1; l.request([book]); await settle();
    assertEqual(l.get(book.key).rating, null, 'not yet a week');
    t = RECHECK_MS + 1; l.request([book]); await settle();
    assertEqual([l.get(book.key).rating, l.get(book.key).summary], [4, 'First text.']);
  });
});
