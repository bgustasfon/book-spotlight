// Phase 9: the paged bottom bar (SPEC 7.3).
import { group, test, assertEqual } from './harness.js';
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
