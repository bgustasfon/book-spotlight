// Phase 9: the paged bottom bar (SPEC 7.3).
import { group, test, assert, assertEqual } from './harness.js';
import { sceneById } from '../js/themes.js';
import { resolvePieces } from '../js/ui/scene.js';
import { barPages, pageOf } from '../js/shelf.js';
import { GENRES } from '../js/books.js';

group('Phase 9: paged bottom bar (7.3)', () => {
  test('8 or fewer genres stay on one page, with no Next page', () => {
    assertEqual(barPages(GENRES.slice(0, 8)).length, 1);
    assertEqual(barPages([]), [[]]);
  });
  test('14 genres make two pages of 7, in Tab Order', () => {
    const pages = barPages(GENRES);
    assertEqual(pages.map((p) => p.length), [7, 7]);
    assertEqual(pages.flat(), GENRES);
  });
  test('pages are balanced: 9 genres are 5 + 4, never 7 + 2', () => {
    assertEqual(barPages(GENRES.slice(0, 9)).map((p) => p.length), [5, 4]);
    assertEqual(barPages(GENRES.slice(0, 13)).map((p) => p.length), [7, 6]);
    assertEqual(barPages(GENRES.slice(0, 15).concat(['A', 'B'])).map((p) => p.length), [6, 6, 4]);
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
