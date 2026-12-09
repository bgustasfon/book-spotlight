import { group, test, assert, assertEqual } from './harness.js';
import { parseBooks } from '../js/books.js';
import {
  titleMatches, authorMatches, pickOpenLibrary, roundRating, goodCoverSize, coverLinkUrl,
  lookupBook, createLookups, RETRY_MS, LOOKUP_VERSION,
} from '../js/lookup.js';
import {
  cleanSummary, needsCareful, summaryId, summaryState, summaryVisible, createApprovalStore,
} from '../js/summaries.js';
import { buildCatalog, isCandidate } from '../js/catalog.js';
import { toCards } from '../js/flags.js';
import { STRINGS } from '../js/strings.js';

const HEADER = ['Title (required)', 'Author (required)', 'Genres (required, up to 3)', 'Status (required)',
  'Cover Link (auto-fills if left blank)', 'Summary (auto-fills if left blank)', 'Star Rating (auto-fills if left blank)'];
const books = (...rows) => parseBooks([HEADER, ...rows]).books;
const row = (title, author, { genres = 'Real Life', status = 'Shelf Only', cover = '', summary = '', rating = '' } = {}) =>
  [title, author, genres, status, cover, summary, rating];

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function until(check, tries = 400) {
  for (let i = 0; i < tries && !check(); i += 1) await tick();
  assert(check(), 'timed out waiting');
}

// Fake network: the first route whose text is in the URL answers. An Error value throws.
function fakeNet(routes = {}, sizes = {}) {
  const calls = [];
  return {
    calls,
    fetchJson: async (url) => {
      calls.push(url);
      for (const [part, value] of Object.entries(routes)) {
        if (!url.includes(part)) continue;
        if (value instanceof Error) throw value;
        return typeof value === 'function' ? value(url) : value;
      }
      throw new Error('offline');
    },
    imageSize: async (url) => sizes[url] ?? null,
  };
}

const OL_COVER = 'https://covers.openlibrary.org/b/id/42-L.jpg';
const GOOD = { width: 400, height: 600 };
const PLACEHOLDER = { width: 79, height: 79 };
const hatchetSearch = {
  docs: [
    { key: '/works/OL2W', title: 'Hatchet Jobs', author_name: ['Someone Else'], cover_i: 7 },
    { key: '/works/OL1W', title: 'Hatchet', author_name: ['Gary Paulsen'], cover_i: 42, first_publish_year: 1987, number_of_pages_median: 195, ratings_average: 4.04, ratings_count: 120 },
  ],
};
const hatchetWork = { description: { type: '/type/text', value: 'Brian survives alone in the wilderness.' } };
const hatchet = { title: 'Hatchet', author: 'Gary Paulsen', key: 'hatchet|garypaulsen' };

group('Phase 3: matching search results', () => {
  test('titles match despite articles, "(novel)" and series notes', () => {
    assert(titleMatches('Hatchet', 'Hatchet (novel)'));
    assert(titleMatches('The Lightning Thief', 'Lightning Thief (Percy Jackson, Book 1)'));
    assert(titleMatches('Amulet: The Stonekeeper', 'Amulet'));
    assert(titleMatches('Greenglass House', 'Greenglas House'), 'one typo is fine');
    assert(!titleMatches('Hatchet', 'Hatchets and Hammers'));
    assert(!titleMatches('Holes', 'Hole'), 'short titles must match exactly');
  });
  test('authors match on surname, including books with two authors', () => {
    assert(authorMatches('Gary Paulsen', ['G. Paulsen']));
    assert(authorMatches('William Kamkwamba, Bryan Mealer', 'Bryan Mealer'));
    assert(!authorMatches('Gary Paulsen', ['Gary Smith']));
  });
  test('Open Library pick: exact title, then author, then a cover', () => {
    assertEqual(pickOpenLibrary(hatchetSearch.docs, 'Hatchet', 'Gary Paulsen').key, '/works/OL1W');
    const docs = [
      { key: 'a', title: 'Holes', author_name: ['Other'] },
      { key: 'b', title: 'Holes', author_name: ['Louis Sachar'] },
      { key: 'c', title: 'Holes', author_name: ['Louis Sachar'], cover_i: 1 },
    ];
    assertEqual(pickOpenLibrary(docs, 'Holes', 'Louis Sachar').key, 'c');
    assertEqual(pickOpenLibrary([{ key: 'x', title: 'Something Else' }], 'Holes', 'Louis Sachar'), null);
  });
  test('ratings need at least 3 votes and round to one decimal', () => {
    assertEqual(roundRating(4.04, 120), 4);
    assertEqual(roundRating(3.876, 3), 3.9);
    assertEqual(roundRating(5, 2), null);
  });
  test('a placeholder-sized image is not a cover', () => {
    assert(goodCoverSize(GOOD));
    assert(!goodCoverSize(PLACEHOLDER), '79 x 79 grey square');
    assert(!goodCoverSize({ width: 600, height: 400 }), 'wider than tall');
    assert(!goodCoverSize(null), 'failed to load');
  });
});

group('Phase 3: sheet cover links (6.2)', () => {
  test('Google Drive share links become direct image links', () => {
    const want = 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOp&sz=w800';
    assertEqual(coverLinkUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing'), want);
    assertEqual(coverLinkUrl('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp'), want);
    assertEqual(coverLinkUrl('  https://example.com/cover.jpg '), 'https://example.com/cover.jpg');
    assertEqual(coverLinkUrl(''), '');
  });
});

group('Phase 3: looking up one book', () => {
  test('Open Library gives cover, cleaned summary, rating, pages and year', async () => {
    const net = fakeNet({ 'search.json': hatchetSearch, 'OL1W.json': hatchetWork }, { [OL_COVER]: GOOD });
    const r = await lookupBook(hatchet, { ...net, now: () => 5 });
    assertEqual(r.cover, OL_COVER);
    assertEqual(r.coverSource, 'Open Library');
    assertEqual(r.summary, 'Brian survives alone in the wilderness.');
    assertEqual([r.rating, r.pages, r.year, r.incomplete, r.v, r.at], [4, 195, 1987, false, LOOKUP_VERSION, 5]);
    assert(!net.calls.some((u) => u.includes('itunes')), 'no backup needed');
  });
  test('a placeholder Open Library cover moves on to Wikipedia, then iTunes', async () => {
    const art = 'https://is1.mzstatic.com/image/thumb/abc/100x100bb.jpg';
    const big = art.replace('100x100', '600x600');
    const net = fakeNet({
      'search.json': hatchetSearch,
      'OL1W.json': hatchetWork,
      'wikipedia.org': { query: { pages: { 1: { title: 'Gary Paulsen', original: { source: 'https://upload.wikimedia.org/p.jpg' } } } } },
      'itunes.apple.com': { results: [{ trackName: 'Hatchet', artistName: 'Gary Paulsen', artworkUrl100: art }] },
    }, { [OL_COVER]: PLACEHOLDER, 'https://upload.wikimedia.org/p.jpg': GOOD, [big]: GOOD });
    const r = await lookupBook(hatchet, net);
    assertEqual(r.cover, big, 'Wikipedia page title did not match the book, so iTunes');
    assertEqual(r.coverSource, 'iTunes');
  });
  test('an unreachable Open Library marks the result incomplete, backups still run', async () => {
    const net = fakeNet({ 'search.json': new Error('blocked'), 'wikipedia.org': { query: { pages: { 1: { title: 'Hatchet (novel)', original: { source: 'w.jpg' } } } } } }, { 'w.jpg': GOOD });
    const r = await lookupBook(hatchet, net);
    assert(r.incomplete);
    assertEqual([r.cover, r.coverSource, r.summary], ['w.jpg', 'Wikipedia', '']);
  });
  test('Google Books fills gaps, and one failure turns it off for the session', async () => {
    const gb = { disabled: false };
    const net = fakeNet({
      'search.json': { docs: [] },
      'googleapis.com': { items: [{ volumeInfo: { title: 'Hatchet', description: '<p>A boy &amp; a hatchet.</p>', averageRating: 4, ratingsCount: 9, pageCount: 192, publishedDate: '2000-01-01' } }] },
    });
    const r = await lookupBook(hatchet, { ...net, googleBooks: gb });
    assertEqual([r.summary, r.summarySource, r.rating, r.pages, r.year], ['A boy & a hatchet.', 'Google Books', 4, 192, 2000]);

    const failing = fakeNet({ 'search.json': { docs: [] }, 'googleapis.com': new Error('429') });
    await lookupBook(hatchet, { ...failing, googleBooks: gb });
    assert(gb.disabled, 'turned off after the failure');
    const before = failing.calls.length;
    await lookupBook({ ...hatchet, title: 'Holes' }, { ...failing, googleBooks: gb });
    assert(!failing.calls.slice(before).some((u) => u.includes('googleapis')), 'not tried again');
  });
});

group('Phase 3: cleaning summaries (6.4)', () => {
  test('strips HTML, markdown links, source trailers and Open Library notes', () => {
    const raw = 'A <b>brave</b> girl&#39;s [journey](https://x.org) north.  \n\n Read [more][1].   ([source][1])\n\n[1]: https://example.com\n----------\nContains:\n- Book 2';
    assertEqual(cleanSummary(raw), "A brave girl's journey north. Read more.");
    assertEqual(cleanSummary({ type: '/type/text', value: 'Hi **there**.' }), 'Hi there.');
    assertEqual(cleanSummary('Great story. (Source: Amazon)'), 'Great story.');
    assertEqual(cleanSummary(undefined), '');
  });
  test('"Read this one carefully" for long text, web addresses or listed words', () => {
    assert(needsCareful('x'.repeat(901)));
    assert(needsCareful('See www.example.com for more.'));
    assert(needsCareful('What the hell happened?'));
    assert(!needsCareful('A shell washes up on the shore of Hellas.'), 'whole words only');
    assert(!needsCareful('A short, friendly summary.'));
  });
});

group('Phase 3: summary approval and visibility (4.3, 6.4)', () => {
  const store = (approved = [], rejected = []) => ({ approvals: new Set(approved), rejections: new Set(rejected) });
  const [b] = books(row('Hatchet', 'Gary Paulsen'));
  const info = { summary: 'Auto text.', incomplete: false };
  const id = summaryId(b.key, 'Auto text.');

  test('typed summaries count as approved', () => {
    const [typed] = books(row('Hatchet', 'Gary Paulsen', { summary: 'Mine.' }));
    const s = summaryState(typed, info, store());
    assertEqual([s.state, s.text, summaryVisible(s)], ['typed', 'Mine.', true]);
  });
  test('an auto summary is hidden until approved', () => {
    assertEqual(summaryState(b, info, store()).state, 'pending');
    assert(!summaryVisible(summaryState(b, info, store())));
    assertEqual(summaryState(b, info, store([id])).state, 'approved');
  });
  test('a changed summary needs approval again', () => {
    const changed = { summary: 'Auto text, now longer.', incomplete: false };
    assertEqual(summaryState(b, changed, store([id])).state, 'pending');
    assert(summaryId(b.key, 'a') !== summaryId(b.key, 'b'));
  });
  test('rejected, none found, and still looking', () => {
    assertEqual(summaryState(b, info, store([], [id])).state, 'rejected');
    assertEqual(summaryState(b, { summary: '', incomplete: false }, store()).state, 'none');
    assertEqual(summaryState(b, { summary: '', incomplete: true }, store()).state, 'waiting');
    assertEqual(summaryState(b, undefined, store()).state, 'waiting');
  });
  test('the approval store saves, and approving undoes a rejection', () => {
    const mem = {};
    const s1 = createApprovalStore({ load: (k, d) => mem[k] ?? d, save: (k, v) => { mem[k] = v; } });
    s1.reject('a#1');
    s1.approve('a#1');
    assertEqual([mem.approvals, mem.rejections], [['a#1'], []]);
    const s2 = createApprovalStore({ load: (k, d) => mem[k] ?? d, save: () => {} });
    assert(s2.approvals.has('a#1'), 'survives a reload');
  });
  test('only books that could reach a shelf are looked up', () => {
    const list = parseBooks([HEADER,
      row('A', 'X'), row('B', 'X', { genres: '' }), row('C', 'X', { genres: '', status: 'Spotlight + Shelf' }), row('D', 'X', { status: 'Hidden' })]).entries;
    assertEqual(list.filter(isCandidate).map((x) => x.title), ['A', 'C']);
  });
});

group('Phase 3: what students see, and the cards (6.2, 10)', () => {
  const sheet = books(
    row('Typed', 'A', { cover: 'https://drive.google.com/open?id=1AbCdEfGhIjKlMnOp', summary: 'Typed summary.', rating: '4.5' }),
    row('Waiting', 'B'),
    row('Approved', 'C'),
    row('Nothing', 'D'),
    row('Rejected', 'E'),
    row('Broken Link', 'F', { cover: 'https://example.com/missing.jpg', summary: 'Hi.' }),
  );
  const looked = {
    [sheet[0].key]: { cover: 'https://found.jpg', summary: 'Found summary.', rating: 3.1, pages: 200, year: 2001 },
    [sheet[1].key]: { cover: 'https://w.jpg', summary: 'Needs a look.', summarySource: 'Open Library' },
    [sheet[2].key]: { cover: '', summary: 'Approved text.', rating: 4.2, pages: 99 },
    [sheet[3].key]: { cover: '', summary: '' },
    [sheet[4].key]: { cover: '', summary: 'Rejected text.' },
    [sheet[5].key]: { cover: 'https://found2.jpg', summary: '' },
  };
  const store = {
    approvals: new Set([summaryId(sheet[2].key, 'Approved text.')]),
    rejections: new Set([summaryId(sheet[4].key, 'Rejected text.')]),
  };
  const cat = buildCatalog(sheet, {
    getInfo: (k) => looked[k], store, linkStatus: (url) => (url.includes('missing') ? false : true),
  });
  const shown = Object.fromEntries(cat.visible.map((v) => [v.title, v]));

  test('typed Cover Link, Summary and Star Rating always win', () => {
    const t = shown.Typed;
    assertEqual([t.cover, t.summary, t.rating], ['https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOp&sz=w800', 'Typed summary.', 4.5]);
    assertEqual([t.pages, t.year], [200, 2001], 'pages and year still come from the lookup');
  });
  test('only typed or approved summaries reach the shelves', () => {
    assertEqual(cat.visible.map((v) => v.title), ['Typed', 'Approved', 'Broken Link']);
    assertEqual([shown.Approved.summary, shown.Approved.rating], ['Approved text.', 4.2]);
  });
  test('waiting summaries are listed for review with their source', () => {
    assertEqual(cat.review.map((r) => [r.book.title, r.summary, r.source, r.cover]), [['Waiting', 'Needs a look.', 'Open Library', 'https://w.jpg']]);
  });
  test('missing covers use the stand-in and raise No Cover Found', () => {
    assertEqual(shown.Approved.cover, '');
    const noCover = cat.issues.filter((i) => i.type === 'noCoverFound');
    assertEqual(noCover.map((i) => [i.title, i.why]), [['Approved', 'notFound'], ['Nothing', 'notFound'], ['Rejected', 'notFound'], ['Broken Link', 'linkFailed']]);
    assertEqual(shown['Broken Link'].cover, '', 'a link that failed to load shows the stand-in');
    assertEqual(noCover[0].cells, ['E4']);
  });
  test('cards: one for all waiting summaries, then one per book', () => {
    const cards = toCards(cat.issues);
    const waiting = cards.find((c) => c.type === 'summaryNeedsApproval' && c.cells.length === 0);
    assertEqual([waiting.top, waiting.bottom], ['1 summary needs approval.', STRINGS.flags.where.review]);
    const none = cards.find((c) => c.type === 'summaryNeedsApproval' && c.cells.length);
    assertEqual([none.top, none.middle, none.bottom], ['"Nothing" has no summary, so it is off the shelves.', 'No summary was found. Type one in the Summary column.', 'Fix this in cell F5 (Books tab)']);
    const rejected = cards.find((c) => c.type === 'summaryRejected');
    assertEqual([rejected.middle, rejected.bottom], ['Type a new summary in the Summary column.', 'Fix this in cell F6 (Books tab)']);
    const link = cards.find((c) => c.type === 'noCoverFound' && c.top.includes('Broken Link'));
    assertEqual(link.middle, "The cover link didn't load. Check it's shared as Anyone with the link.");
  });
  test('no cover card until the lookup has actually finished', () => {
    const c = buildCatalog(books(row('Slow', 'Z', { summary: 'x' })), { getInfo: () => ({ cover: '', summary: '', incomplete: true }), store });
    assertEqual(c.issues.length, 0);
  });
});

group('Phase 3: caching, a few at a time, gentle pacing (6.1)', () => {
  const list = books(...['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((t) => row(t, 'Author')));
  const memCache = (start = {}) => {
    let stored = start;
    return { load: () => JSON.parse(JSON.stringify(stored)), save: (v) => { stored = JSON.parse(JSON.stringify(v)); }, peek: () => stored };
  };

  test('reloading does not repeat lookups for cached books', async () => {
    const cache = memCache();
    const net = fakeNet({ 'search.json': { docs: [] } });
    const first = createLookups({ cache, ...net, pace: 0 });
    first.request(list);
    await until(() => first.pending === 0);
    const calls = net.calls.length;
    assertEqual(Object.keys(cache.peek()).length, 6);

    const second = createLookups({ cache, ...net, pace: 0 }); // a page reload
    second.request(list);
    await tick();
    assertEqual(net.calls.length, calls, 'no new network calls');
    assertEqual(second.pending, 0);
  });
  test('a renamed book is looked up again, and books gone from the sheet are dropped', async () => {
    const cache = memCache();
    const net = fakeNet({ 'search.json': { docs: [] } });
    const l = createLookups({ cache, ...net, pace: 0 });
    l.request(list);
    await until(() => l.pending === 0);
    const renamed = books(row('One!', 'Author 2'))[0];
    l.request([renamed], new Set([renamed.key, list[1].key]));
    await until(() => l.pending === 0);
    assertEqual(Object.keys(cache.peek()).sort(), [renamed.key, list[1].key].sort());
  });
  test('an incomplete lookup is tried again after the retry time', async () => {
    let now = 1000;
    const cache = memCache();
    const net = fakeNet({}); // everything offline
    const l = createLookups({ cache, ...net, pace: 0, now: () => now });
    l.request([list[0]]);
    await until(() => l.pending === 0);
    assert(l.get(list[0].key).incomplete);
    const calls = net.calls.length;
    l.request([list[0]]);
    assertEqual(net.calls.length, calls, 'not straight away');
    now += RETRY_MS + 1;
    l.request([list[0]]);
    await until(() => l.pending === 0);
    assert(net.calls.length > calls, 'tried again later');
  });
  test('at most 3 books are looked up at once, with a gap between starts', async () => {
    let active = 0;
    let most = 0;
    const waits = [];
    const l = createLookups({
      cache: memCache(),
      fetchJson: async () => { active += 1; most = Math.max(most, active); await tick(5); active -= 1; return { docs: [] }; },
      imageSize: async () => null,
      pace: 50,
      wait: async (ms) => { waits.push(ms); },
    });
    l.request(list);
    await until(() => l.pending === 0, 2000);
    assert(most <= 3, `at most 3 at once (saw ${most})`);
    assert(waits.length >= 5 && waits.every((ms) => ms > 0 && ms <= 50), 'each start waits for the gap');
  });
});
