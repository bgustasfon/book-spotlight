// Phase 10: Teacher Picks (a Teacher Pick column, a tab of its own and a "Recommended by" card).
import { group, test, assert, assertEqual } from './harness.js';
import { parseBooks, TEACHER_PICKS, GENRES } from '../js/books.js';
import { buildPools, visibleTabs } from '../js/shelf.js';
import { buildCatalog, TEACHER_NOTE_MAX } from '../js/catalog.js';
import { parseSettings, resolveTabOrder, defaultSettings } from '../js/settings.js';
import { sceneForTab } from '../js/themes.js';
import { STRINGS } from '../js/strings.js';
import { toCards } from '../js/flags.js';
import { parseCsv } from '../js/csv.js';

const HEADER = ['Title (required)', 'Author (required)', 'Genres (required, up to 3)', 'Status (required)',
  'Cover Link', 'Summary', 'Star Rating', 'Teacher Pick (optional)', 'Why I Recommend It (optional)'];
const row = (title, pick = '', note = '', { genres = 'Humor', status = 'Spotlight + Shelf' } = {}) =>
  [title, 'A. Writer', genres, status, '', `${title} is a story.`, '4', pick, note];
const store = { approvals: new Set(), rejections: new Set() };
const catalogOf = (rows) => buildCatalog(parseBooks([HEADER, ...rows]).books, { getInfo: () => undefined, store });
const text = async (path) => (await fetch(path, { cache: 'no-store' })).text();

group('Phase 10: Teacher Picks', () => {
  test('the Teacher Pick and Why I Recommend It columns are read; a note with no name is ignored', () => {
    const { books, issues } = parseBooks([HEADER, row('One', 'Ms. Patel', 'Choose kind.'), row('Two', '', 'Orphan note'), row('Three')]);
    assertEqual(books.map((b) => [b.teacherPick, b.teacherNote]), [['Ms. Patel', 'Choose kind.'], ['', ''], ['', '']]);
    assertEqual(issues, []);
  });
  test('a sheet without the new columns still works, with no picks', () => {
    const { books } = parseBooks([HEADER.slice(0, 7), row('One').slice(0, 7)]);
    assertEqual([books.length, books[0].teacherPick], [1, '']);
  });
  test('the Teacher Picks tab holds only picked books and shows only when there is one', () => {
    const picked = catalogOf([row('One', 'Ms. Patel'), row('Two'), row('Three', 'Coach', '', { status: 'Hidden' })]).visible;
    const pools = buildPools(picked);
    assertEqual(pools.G.get(TEACHER_PICKS).map((b) => b.title), ['One']);
    assert(visibleTabs(defaultSettings().tabOrder, pools).includes(TEACHER_PICKS));
    const none = buildPools(catalogOf([row('Two')]).visible);
    assert(!visibleTabs(defaultSettings().tabOrder, none).includes(TEACHER_PICKS), 'no picks, no tab');
  });
  test('a picked Shelf Only book with no genre still reaches the Teacher Picks shelf', () => {
    const { visible } = catalogOf([row('Lonely', 'Mr. G', '', { genres: '', status: 'Shelf Only' })]);
    assertEqual(buildPools(visible).G.get(TEACHER_PICKS).map((b) => b.title), ['Lonely']);
  });
  test('Teacher Picks goes after Spotlight by default, or wherever a Tab row names it', () => {
    assertEqual(defaultSettings().tabOrder.slice(0, 3), ['Spotlight', TEACHER_PICKS, GENRES[0]]);
    const issues = [];
    const order = resolveTabOrder(['Spotlight', ...GENRES.slice(0, 4), 'teacher picks'], [], issues);
    assertEqual(order.slice(0, 7), ['Spotlight', ...GENRES.slice(0, 4), TEACHER_PICKS, GENRES[4]]);
    assertEqual([order.length, issues.length], [GENRES.length + 5, 0]);
    resolveTabOrder(['Spotlight', 'Teacher Picks', 'Teacher Picks'], ['F34', 'F35', 'F36'], issues);
    assertEqual(issues.map((i) => [i.type, i.cells[0]]), [['duplicateTab', 'F36']]);
  });
  test('a note with a web address, a word to check or too many words raises Check Teacher Note', () => {
    const long = 'Great book. '.repeat(Math.ceil(TEACHER_NOTE_MAX / 12) + 1);
    const { issues, visible } = catalogOf([
      row('Fine', 'Ms. Patel', 'You will love it.'),
      row('Link', 'Ms. Patel', 'See www.example.com'),
      row('Long', 'Ms. Patel', long),
    ]);
    const cards = toCards(issues.filter((i) => i.type === 'checkTeacherNote'));
    assertEqual(cards.map((c) => [c.top, c.bottom]), [
      ['The teacher note for "Link" has a web address or a word to check. Students can see it now.', 'Fix this in cell I3 (Books tab)'],
      ['The teacher note for "Long" is too long to fit.', 'Fix this in cell I4 (Books tab)'],
    ]);
    assertEqual(visible.length, 3, 'the books stay on the shelves');
  });
  test('Teacher Picks uses the Spotlight scene with an apple bookmark', () => {
    const tp = sceneForTab(TEACHER_PICKS);
    assertEqual([tp.id, tp.motif], [sceneForTab('Spotlight').id, 'apple']);
  });
  test('the card reads "Recommended by", and the new words have no em dashes', () => {
    assertEqual(STRINGS.openBook.teacherPick('Ms. Patel'), 'Recommended by Ms. Patel');
    const words = [STRINGS.flags.names.checkTeacherNote, STRINGS.flags.middle.checkTeacherNote({ why: 'long' }),
      STRINGS.flags.middle.checkTeacherNote({ why: 'careful' })];
    for (const w of words) assert(w && !w.includes('—'), w);
  });
  test('the demo sheet has Teacher Picks at Tab 2 and four picked books', async () => {
    const { settings, issues } = parseSettings(parseCsv(await text('./demo/settings.csv')));
    assertEqual([settings.tabOrder[1], issues.length], [TEACHER_PICKS, 0]);
    const { books } = parseBooks(parseCsv(await text('./demo/books.csv')));
    assertEqual(books.filter((b) => b.teacherPick).length, 4);
  });
});

group('Phase 10: Brad\'s fixes (2026-12-10)', () => {
  test('a page turn blocks closing until it lands, then the book is open again', async () => {
    const { createViewState } = await import('../js/ui/openBook.js');
    const v = createViewState();
    v.tryOpen(); v.opened();
    assert(v.trySwap(), 'an open book can turn the page');
    assertEqual([v.state, v.tryClose(), v.trySwap()], ['swapping', false, false]);
    v.swapped();
    assertEqual(v.state, 'open');
  });
  test('the Manga petals have a hole where the poster is, so they fall behind it', async () => {
    const { behindMaskUrl } = await import('../js/ui/scene.js');
    const { sceneById } = await import('../js/themes.js');
    const petals = sceneById('room-manga').extras.find((x) => x.name === 'petals');
    const svg = decodeURIComponent(behindMaskUrl(petals));
    assert(svg.includes("M36 6h338v338h-338Z"), svg);
  });
  test('the Humor balloons sway from their knot on the table instead of bobbing', async () => {
    const { sceneById } = await import('../js/themes.js');
    const b = sceneById('room-humor').extras.find((x) => x.name === 'balloons');
    assertEqual([b.motion, b.y + b.height], ['sway-tied', 700], 'the box ends at the table top');
  });
  test('the sound files Brad supplied are in place', async () => {
    const { SOUNDS } = await import('../js/sound.js');
    for (const url of Object.values(SOUNDS)) {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      assert(res.ok, `${url} is missing`);
    }
  });
});

group('Phase 10: covers for titles with a subtitle or a series name (2026-12-11)', () => {
  test('a spaced dash starts a subtitle, like a colon', async () => {
    const { titleMatches } = await import('../js/lookup.js');
    assert(titleMatches('THE NEVERFEAR - IMPOSSIBLE CREATURES BOOK 3', 'The Neverfear'));
    assert(!titleMatches('Spider-Man', 'Spider'), 'a dash inside a word is not a subtitle');
  });
  test('in a series, the exact whole title wins over another book of the series', async () => {
    const { lookupBook } = await import('../js/lookup.js');
    const results = [
      { trackName: 'History Smashers: The Great Chicago Fire', artistName: 'Kate Messner', artworkUrl100: 'https://x/fire/100x100bb.jpg' },
      { trackName: 'History Smashers: The Space Race', artistName: 'Kate Messner', artworkUrl100: 'https://x/space/100x100bb.jpg' },
    ];
    const r = await lookupBook({ title: 'HISTORY SMASHERS - THE SPACE RACE', author: 'Kate Messner' }, {
      sources: ['Apple Books'], fetchJson: async () => ({ results }), imageSize: async () => ({ width: 400, height: 600 }),
    });
    assertEqual(r.cover, 'https://x/space/600x600bb.jpg');
  });
  test('a series name finds its books by number', async () => {
    const { seriesNumber } = await import('../js/lookup.js');
    assertEqual([
      seriesNumber('RIVAL HIGH', "Avery's Story: A NEXT Novel (Rival High #1)"),
      seriesNumber('RIVAL HIGH', "Madison's Story: A NEXT Novel (Rival High #2)"),
      seriesNumber('RIVAL HIGH', 'Rival'),
      seriesNumber('Wings of Fire', 'The Dragonet Prophecy (Wings of Fire, Book 1)'),
    ], [1, 2, null, 1]);
  });
  test('Apple Books picks book 1 of the series by the right author', async () => {
    const { lookupBook } = await import('../js/lookup.js');
    const results = [
      { trackName: "Madison's Story: A NEXT Novel (Rival High #2)", artistName: 'Candace Buford', artworkUrl100: 'https://x/2/100x100bb.jpg' },
      { trackName: "Avery's Story: A NEXT Novel (Rival High #1)", artistName: 'Candace Buford', artworkUrl100: 'https://x/1/100x100bb.jpg' },
      { trackName: 'Rival', artistName: 'Sara Bennett Wealer', artworkUrl100: 'https://x/3/100x100bb.jpg' },
    ];
    const r = await lookupBook({ title: 'RIVAL HIGH', author: 'Candace Buford' }, {
      sources: ['Apple Books'], fetchJson: async () => ({ results }), imageSize: async () => ({ width: 400, height: 600 }),
    });
    assertEqual(r.cover, 'https://x/1/600x600bb.jpg');
  });
});

group('Phase 10: ": A Novel" (2026-12-11)', () => {
  test('"Soundtrack: A Novel" counts as the exact title SOUNDTRACK, and keeps the store order', async () => {
    const { lookupBook } = await import('../js/lookup.js');
    const results = [
      { trackName: 'Soundtrack: A Novel', artistName: 'Jason Reynolds', artworkUrl100: 'https://x/en/100x100bb.jpg' },
      { trackName: 'Soundtrack', artistName: 'Jason Reynolds', artworkUrl100: 'https://x/nl/100x100bb.jpg' },
    ];
    const r = await lookupBook({ title: 'SOUNDTRACK', author: 'Jason Reynolds' }, {
      sources: ['Apple Books'], fetchJson: async () => ({ results }), imageSize: async () => ({ width: 400, height: 600 }),
    });
    assertEqual(r.cover, 'https://x/en/600x600bb.jpg');
  });
});
