// Fixes from testing the librarian's real book list (2026-12-09).
import { group, test, assert, assertEqual } from './harness.js';
import { firstAuthor, lookupBook } from '../js/lookup.js';

function fakeNet(routes) {
  const calls = [];
  return {
    calls,
    fetchJson: async (url) => {
      calls.push(url);
      for (const [part, value] of Object.entries(routes)) if (url.includes(part)) return value;
      throw new Error('offline');
    },
    imageSize: async () => null,
  };
}

group('Book lookup with a real book list', () => {
  test('searches use the first author only, without nicknames', () => {
    assertEqual(firstAuthor('Maia Kobabe & Swati "Lucky" Srikumar'), 'Maia Kobabe');
    assertEqual(firstAuthor('William Kamkwamba, Bryan Mealer'), 'William Kamkwamba');
    assertEqual(firstAuthor('Kate Messner and Dylan Meconis'), 'Kate Messner');
    assertEqual(firstAuthor('Tiffany D. Jackson'), 'Tiffany D. Jackson');
  });

  test('Open Library is asked with the first author', async () => {
    const net = fakeNet({});
    await lookupBook({ title: 'OPTING OUT', author: 'Maia Kobabe & Swati "Lucky" Srikumar' }, net);
    const search = net.calls.find((u) => u.includes('search.json'));
    assert(search.includes('author=Maia%20Kobabe&'), search);
  });

  test('Apple Books supplies the rating when Open Library has too few votes', async () => {
    const net = fakeNet({
      'search.json': { docs: [{ key: '/works/X', title: 'Hatchet', author_name: ['Gary Paulsen'], ratings_average: 4.9, ratings_count: 1 }] },
      'X.json': {},
      'itunes.apple.com': { results: [{ trackName: 'Hatchet', artistName: 'Gary Paulsen', averageUserRating: 4.5, userRatingCount: 4492 }] },
    });
    const r = await lookupBook({ title: 'Hatchet', author: 'Gary Paulsen' }, net);
    assertEqual(r.rating, 4.5);
  });

  test('a brand-new book with no ratings anywhere has no stars', async () => {
    const net = fakeNet({
      'search.json': { docs: [] },
      'itunes.apple.com': { results: [{ trackName: 'Absent', artistName: 'Rex Ogle' }] },
    });
    const r = await lookupBook({ title: 'ABSENT', author: 'Rex Ogle' }, net);
    assertEqual(r.rating, null);
  });
});
