import { group, test, assert, assertEqual, assertRejects } from './harness.js';
import { TAB_GIDS } from '../js/config.js';
import { parseCsv, columnLetter, cellRef } from '../js/csv.js';
import {
  parseBooks, mapHeaders, matchGenre, normaliseGenre, parseRating, matchStatus, GENRES, GENRE_ALIASES, editDistance,
} from '../js/books.js';
import {
  parseSettings, normaliseLabel, parseMonthDay, rangesOverlap, truncate, defaultSettings, resolveTabOrder,
} from '../js/settings.js';
import { toCards, cardId } from '../js/flags.js';
import {
  extractKey, parseDiscoveredGids, fetchTabs, createSheetSync, readSheet, SheetError,
} from '../js/sheet.js';
import { STRINGS } from '../js/strings.js';

const HEADER = [
  'Title (required)', 'Author (required)', 'Genres (required, up to 3)', 'Status (required)',
  'Cover Link (auto-fills if left blank)', 'Summary (auto-fills if left blank)', 'Star Rating (auto-fills if left blank)',
];
const book = (title, author, genres = 'Real Life', status = 'Shelf Only', rating = '', summary = '') =>
  [title, author, genres, status, '', summary, rating];
const parse = (...rows) => parseBooks([HEADER, ...rows]);
const ofType = (issues, type) => issues.filter((i) => i.type === type);

// Settings rows shaped like the real card layout: label in B, value in C.
const settingsRows = (pairs) => [['', 'BOOK SPOTLIGHT SETTINGS'], ...pairs.map(([label, value]) => ['', label, value])];

const text = async (path) => (await fetch(path, { cache: 'no-store' })).text();
const demoBooks = async () => parseBooks(parseCsv(await text('./demo/books.csv')));
const demoSettings = async (file = 'settings.csv') => parseSettings(parseCsv(await text(`./demo/${file}`)));

// ---------------------------------------------------------------------------
group('CSV parser (Phase 1)', () => {
  test('plain fields and a trailing line without a newline', () => {
    assertEqual(parseCsv('a,b,c\n1,2,3'), [['a', 'b', 'c'], ['1', '2', '3']]);
  });
  test('quoted commas, doubled quotes and line breaks stay inside one field', () => {
    const rows = parseCsv('"Smith, J.","She said ""hi""","line one\nline two"\r\nx,y,z\r\n');
    assertEqual(rows, [['Smith, J.', 'She said "hi"', 'line one\nline two'], ['x', 'y', 'z']]);
  });
  test('CRLF inside a quoted field becomes a plain line break', () => {
    assertEqual(parseCsv('"a\r\nb"'), [['a\nb']]);
  });
  test('a byte order mark does not stick to the first header', () => {
    assertEqual(parseCsv('﻿Title,Author')[0], ['Title', 'Author']);
  });
  test('empty fields are kept so columns line up', () => {
    assertEqual(parseCsv(',,x,\n'), [['', '', 'x', '']]);
  });
  test('column letters and cell references', () => {
    assertEqual([columnLetter(0), columnLetter(25), columnLetter(26), columnLetter(27)], ['A', 'Z', 'AA', 'AB']);
    assertEqual(cellRef(2, 4), 'E3');
  });
});

// ---------------------------------------------------------------------------
group('Books headers (SPEC 3.2)', () => {
  test('columns are matched by the text before the bracket, case-insensitive', () => {
    const map = mapHeaders(['  STATUS (pick one)', 'title', 'Author (required)', 'Genres']);
    assertEqual([map.status, map.title, map.author, map.genres], [0, 1, 2, 3]);
  });
  test('columns in a different order still read correctly', () => {
    const { books } = parseBooks([
      ['Author (required)', 'Title (required)', 'Status (required)', 'Genres (required, up to 3)'],
      ['Gary Paulsen', 'Hatchet', 'Shelf Only', 'Real Life'],
    ]);
    assertEqual([books[0].title, books[0].author, books[0].cells.title], ['Hatchet', 'Gary Paulsen', 'B2']);
  });
  test('each book keeps its sheet row and the cell of every field', () => {
    const { books } = parse(book('A', 'B'), book('C', 'D'));
    assertEqual([books[1].row, books[1].cells.genres, books[1].cells.rating], [3, 'C3', 'G3']);
  });
});

group('Books rules (SPEC 4.1)', () => {
  test('rule 1: fully blank rows are ignored with no flag', () => {
    const { entries, issues } = parse(['', '', '', '', '', '', ''], book('Holes', 'Louis Sachar'));
    assertEqual([entries.length, issues.length, entries[0].row], [1, 0, 3]);
  });
  test('rule 2: a missing author keeps the book off shelves and points at the author cell', () => {
    const { books, entries, issues } = parse(book('Holes', ''));
    assertEqual([books.length, entries[0].state], [0, 'missing']);
    assertEqual(ofType(issues, 'missingTitleAuthor')[0].cells, ['B2']);
  });
  test('rule 2: a missing title and author points at both cells', () => {
    const { issues } = parse(['', '', 'Real Life', 'Shelf Only', '', 'A summary', '']);
    assertEqual(ofType(issues, 'missingTitleAuthor')[0].cells, ['A2', 'B2']);
  });
  test('rule 3: genres match after removing case, spaces, punctuation, & and "and"', () => {
    const { books, issues } = parse(book('X', 'Y', 'adventure and fantasy, sci fi, GRAPHIC NOVELS'));
    assertEqual(books[0].genres, ['Adventure & Fantasy', 'Sci-Fi', 'Graphic Novels']);
    assertEqual(issues.length, 0);
  });
  test('rule 3: a near miss is used and raises Spelling Error', () => {
    const { books, issues } = parse(book('Pax', 'Sara Pennypacker', 'Realistc Fction'));
    assertEqual(books[0].genres, ['Realistic Fiction']);
    assertEqual(ofType(issues, 'spellingError')[0].tokens, [{ token: 'Realistc Fction', genre: 'Realistic Fiction' }]);
  });
  test('rule 3: an unknown genre is dropped and raises Spelling Error', () => {
    const { books, issues } = parse(book('X', 'Y', 'Realistic Fiction, Poetry'));
    assertEqual(books[0].genres, ['Realistic Fiction']);
    assertEqual(ofType(issues, 'spellingError')[0].tokens, [{ token: 'Poetry', genre: null }]);
  });
  test('rule 3: fuzzy matching stops at 2 edits', () => {
    assertEqual(matchGenre('Sprots')?.genre, 'Sports');
    assertEqual(matchGenre('Mystery'), null);
    assertEqual(normaliseGenre('Mystery & Thrillers'), 'mysterythrillers');
  });
  test('rule 3: the old names Scary Stories, Real Life and True Stories still work, with no flag (Phase 9)', () => {
    const { books, issues } = parse(book('X', 'Y', 'scary stories, Real Life, True Stories'));
    assertEqual([books[0].genres, issues.length], [['Horror', 'Realistic Fiction', 'Non-Fiction'], 0]);
  });
  // Fuzzy matching allows 2 edits, so a genre typed correctly must never read as a typo of another.
  // Closest pair: Horror and Humor (3 edits). A typo between them raises Spelling Error naming the guess.
  test('rule 3: no genre name is a near miss of another', () => {
    const names = [...GENRES, ...Object.keys(GENRE_ALIASES)].map(normaliseGenre);
    for (let a = 0; a < names.length; a += 1) {
      for (let b = a + 1; b < names.length; b += 1) assert(editDistance(names[a], names[b]) > 2, `${names[a]} / ${names[b]}`);
    }
  });
  test('rule 3: repeated genres are removed', () => {
    const { books, issues } = parse(book('X', 'Y', 'Sci-Fi, sci fi, Sci-Fi'));
    assertEqual([books[0].genres, issues.length], [['Sci-Fi'], 0]);
  });
  test('rule 4: more than 3 genres keeps the first 3 and raises Too Many Genres', () => {
    const { books, issues } = parse(book('X', 'Y', 'Graphic Novels, Sci-Fi, Horror, Adventure & Fantasy'));
    assertEqual(books[0].genres, ['Graphic Novels', 'Sci-Fi', 'Horror']);
    assertEqual(ofType(issues, 'tooManyGenres')[0].cells, ['C2']);
  });
  test('rule 5: no valid genre raises Missing Genre but keeps the book for the Spotlight page', () => {
    const { books, issues } = parse(book('Dog Man', 'Dav Pilkey', '', 'Spotlight + Shelf'), book('Front Desk', 'Kelly Yang', 'Poetry'));
    assertEqual(books.map((b) => [b.genres.length, b.status]), [[0, 'Spotlight + Shelf'], [0, 'Shelf Only']]);
    assertEqual(ofType(issues, 'missingGenre').map((i) => i.cells[0]), ['C2', 'C3']);
  });
  test('rule 6: status matches case-insensitively', () => {
    assertEqual([matchStatus('shelf only'), matchStatus('SPOTLIGHT + SHELF'), matchStatus('hidden')], ['Shelf Only', 'Spotlight + Shelf', 'Hidden']);
  });
  test('rule 6: a blank or unknown status is treated as Shelf Only and flagged', () => {
    const { books, issues } = parse(book('A', 'B', 'Real Life', ''), book('C', 'D', 'Real Life', 'Maybe'));
    assertEqual(books.map((b) => b.status), ['Shelf Only', 'Shelf Only']);
    assertEqual(ofType(issues, 'blankStatus').map((i) => [i.cells[0], i.value]), [['D2', ''], ['D3', 'Maybe']]);
  });
  test('rule 7: Hidden books are excluded and raise no flags, even with other problems', () => {
    const { books, entries, issues } = parse(book('Secret', '', '', 'Hidden'));
    assertEqual([books.length, entries[0].state, issues.length], [0, 'hidden', 0]);
  });
  test('rule 8: duplicates match on normalised title and author; the first row wins', () => {
    const { books, entries, issues } = parse(book('Wonder', 'R.J. Palacio'), book('WONDER', 'r.j. palacio'), book('Wonder!', 'RJ Palacio'));
    assertEqual([books.length, books[0].row, entries[1].state], [1, 2, 'duplicate']);
    assertEqual(ofType(issues, 'duplicate')[0].rows, [2, 3, 4]);
  });
  test('rule 8: a Hidden copy does not count as a duplicate', () => {
    const { issues } = parse(book('Wonder', 'R.J. Palacio'), book('Wonder', 'R.J. Palacio', 'Real Life', 'Hidden'));
    assertEqual(issues.length, 0);
  });
  test('rule 9: typed ratings count only from 1 to 5, decimals allowed', () => {
    assertEqual([parseRating('4.5'), parseRating(' 3 '), parseRating('6'), parseRating('0'), parseRating('great'), parseRating('')], [4.5, 3, null, null, null, null]);
  });
});

group('Books demo data', () => {
  test('commas inside a title and an author, and a two-line summary, survive', async () => {
    const { books } = await demoBooks();
    const titanic = books.find((b) => b.title.startsWith('I Survived'));
    const wind = books.find((b) => b.title.startsWith('The Boy Who'));
    assertEqual(titanic.title, 'I Survived the Sinking of the Titanic, 1912');
    assertEqual(wind.author, 'William Kamkwamba, Bryan Mealer');
    assert(wind.summary.includes('\nBased on a true story.'), 'summary line break kept');
    assertEqual(wind.rating, null, 'rating 6 ignored');
  });
  test('every deliberate problem is flagged with the right cell', async () => {
    const { issues, books, entries } = await demoBooks();
    const where = (type) => ofType(issues, type).map((i) => (i.rows ? i.rows.join('+') : i.cells.join('+')));
    assertEqual(where('missingTitleAuthor'), ['B26']);
    assertEqual(where('spellingError'), ['C27', 'C28']);
    assertEqual(where('tooManyGenres'), ['C29']);
    assertEqual(where('missingGenre'), ['C33', 'C34']);
    assertEqual(where('blankStatus'), ['D31']);
    assertEqual(where('duplicate'), ['2+30']);
    // 41 data rows minus 1 blank row; then minus Hidden, missing author and the duplicate.
    assertEqual([entries.length, books.length], [40, 37]);
  });
});

// ---------------------------------------------------------------------------
group('Settings labels (SPEC 3.3)', () => {
  test('grey hints after a middle dot, (minutes), (%) and second lines are ignored', () => {
    assertEqual(normaliseLabel('Idle Reset (minutes) · default 2'), 'idle reset');
    assertEqual(normaliseLabel('Surprise Pick Chance (%) · default 100'), 'surprise pick chance');
    assertEqual(normaliseLabel('Seasonal Touches in Genre Rooms\ndefault TRUE'), 'seasonal touches in genre rooms');
    assertEqual(normaliseLabel('  Banner   Title '), 'banner title');
  });
  test('the clean demo sheet reads every setting with no flags, and records value cells', async () => {
    const { settings, cells, issues } = await demoSettings();
    assertEqual(issues, []);
    // The demo names a Featured Author (Phase 11); every other setting is the default.
    assertEqual(settings, { ...defaultSettings(), authorSpotlight: 'Kwame Alexander' });
    assertEqual([cells.bannerTitle, cells.idleResetMin, cells.seasonalTouches, cells.surpriseChance], ['C6', 'F6', 'C18', 'C35']);
  });
  test('a setting can be anywhere on the card layout', () => {
    const { settings, cells } = parseSettings([['', '', '', ''], ['', '', 'New Ribbon Days · default 7', '14']]);
    assertEqual([settings.newRibbonDays, cells.newRibbonDays], [14, 'D2']);
  });
  test('missing labels use the default silently', () => {
    const { settings, issues } = parseSettings(settingsRows([['Banner Title', 'Hi']]));
    assertEqual([settings.idleResetMin, settings.owlAlert, issues.length], [2, true, 0]);
  });
});

group('Settings rules (SPEC 4.2)', () => {
  test('numbers above the limit use the maximum and raise Out of Range', () => {
    const { settings, issues } = parseSettings(settingsRows([['New Ribbon Days', '90']]));
    assertEqual([settings.newRibbonDays, issues[0].type, issues[0].cells[0]], [60, 'outOfRange', 'C2']);
  });
  test('numbers below the limit use the minimum', () => {
    const { settings, issues } = parseSettings(settingsRows([['Books Refreshed', '0']]));
    assertEqual([settings.booksRefreshed, issues.length], [1, 1]);
  });
  test('non-numbers and blanks use the default and raise Out of Range', () => {
    const { settings, issues } = parseSettings(settingsRows([['Idle Reset (minutes)', 'two'], ['Pause Length (minutes)', '']]));
    assertEqual([settings.idleResetMin, settings.pauseLengthMin, issues.length], [2, 50, 2]);
  });
  test('decimals round, and a percent sign is allowed on Surprise Pick Chance', () => {
    const { settings, issues } = parseSettings(settingsRows([['Shelf Refresh Every (minutes)', '14.6'], ['Surprise Pick Chance (%)', '75%']]));
    assertEqual([settings.refreshEveryMin, settings.surpriseChance, issues.length], [15, 75, 0]);
  });
  test('booleans must be TRUE or FALSE; anything else uses the default without a card', () => {
    const { settings, issues } = parseSettings(settingsRows([['Owl Alert', 'yes'], ['Reduced Motion', 'TRUE']]));
    assertEqual([settings.owlAlert, settings.reducedMotion, issues.length], [true, true, 0]);
  });
  test('dropdown values match case-insensitively; unknown values use the default', () => {
    const { settings } = parseSettings(settingsRows([['Refresh Style', 'all at once'], ['Text Size', 'Huge']]));
    assertEqual([settings.refreshStyle, settings.textSize], ['All at once', 'Normal']);
  });
  test('a Banner Title over 20 characters is shortened with an ellipsis and raises Too Long', () => {
    const { settings, issues } = parseSettings(settingsRows([['Banner Title', 'Welcome to the Library Book Spotlight']]));
    assertEqual([Array.from(settings.bannerTitle).length, settings.bannerTitle.endsWith('…'), issues[0].type], [20, true, 'tooLong']);
  });
  test('a saying over 25 characters is shortened; blank sayings stay blank', () => {
    const { settings, issues } = parseSettings(settingsRows([['Saying 1', 'Spooky Reads Are Coming Very Soon!'], ['Saying 2', '']]));
    const len = Array.from(settings.sayings[0]).length;
    assert(len <= 25 && settings.sayings[0].endsWith('\u2026'), `shortened to ${len}`);
    assertEqual([settings.sayings[1], issues.length], ['', 1]);
    assertEqual(truncate('Short', 25), 'Short');
  });
  test('Passcode Lock with a passcode that is not 4 digits raises Missing Passcode', () => {
    const bad = parseSettings(settingsRows([['Passcode Lock', 'TRUE'], ['Passcode', '12a']]));
    const off = parseSettings(settingsRows([['Passcode Lock', 'FALSE'], ['Passcode', '12a']]));
    const good = parseSettings(settingsRows([['Passcode Lock', 'TRUE'], ['Passcode', '0420']]));
    assertEqual([bad.issues[0]?.type, bad.issues[0]?.cells[0], off.issues.length, good.issues.length], ['missingPasscode', 'C3', 0, 0]);
  });
  test('Tab Order: Tab 1 is always Spotlight and every genre appears exactly once', () => {
    const issues = [];
    const order = resolveTabOrder(
      ['Mystery & Thrillers', 'Adventure & Fantasy', 'Sci-Fi', 'sci fi', 'Horror', 'Realistic Fiction', '', 'Nonsense', 'Sports',
        'Manga', 'Humor', 'Romance', 'Dystopian', 'Supernatural', 'Non-Fiction'],
      Array.from({ length: 15 }, (_, i) => `F${34 + i}`),
      issues,
    );
    assertEqual(order, ['Spotlight', 'Teacher Picks', 'Adventure & Fantasy', 'Sci-Fi', 'Mystery & Thrillers', 'Horror', 'Realistic Fiction',
      'Graphic Novels', 'Historical Fiction', 'Sports', 'Manga', 'Humor', 'Romance', 'Dystopian', 'Supernatural', 'Non-Fiction',
      'Novels in Verse', 'New to SGMS', 'Author Spotlight', 'Monthly Read']);
    assertEqual(issues.map((i) => [i.type, i.cells[0], i.tabNumber]), [['duplicateTab', 'F37', 4]]);
    assertEqual(new Set(order.slice(1)).size, GENRES.length + 4, 'every genre plus Teacher Picks and the 3 Phase 11 tabs');
  });
  test('Tab Order: an older sheet with only Tab 1 to 9 and the old genre names still lists all 15 genres, with Teacher Picks after Spotlight and the Phase 11 tabs at the end', () => {
    const issues = [];
    const order = resolveTabOrder(
      ['Spotlight', 'Sports', 'True Stories', 'Adventure & Fantasy', 'Sci-Fi', 'Mystery & Thrillers', 'Scary Stories', 'Real Life', 'Graphic Novels'],
      [], issues,
    );
    assertEqual(order, ['Spotlight', 'Teacher Picks', 'Sports', 'Non-Fiction', 'Adventure & Fantasy', 'Sci-Fi', 'Mystery & Thrillers', 'Horror',
      'Realistic Fiction', 'Graphic Novels', 'Romance', 'Historical Fiction', 'Humor', 'Manga', 'Dystopian', 'Supernatural',
      'Novels in Verse', 'New to SGMS', 'Author Spotlight', 'Monthly Read']);
    assertEqual(issues.length, 0);
  });
  test('Theme Calendar dates read "Mon D", full names, missing spaces and date cells', () => {
    assertEqual(parseMonthDay('Aug 1'), { month: 8, day: 1 });
    assertEqual(parseMonthDay('August 1'), { month: 8, day: 1 });
    assertEqual(parseMonthDay('feb10'), { month: 2, day: 10 });
    assertEqual(parseMonthDay('Sept 3'), { month: 9, day: 3 });
    assertEqual(parseMonthDay('8/1/2026'), { month: 8, day: 1 });
    assertEqual(parseMonthDay('Feb 29'), { month: 2, day: 29 });
    assertEqual([parseMonthDay('Feb 30'), parseMonthDay('Febuary 3'), parseMonthDay('Ma 3'), parseMonthDay('')], [null, null, null, null]);
  });
  test('date ranges overlap correctly, including ranges across New Year', () => {
    const r = (m1, d1, m2, d2) => ({ start: { month: m1, day: d1 }, end: { month: m2, day: d2 } });
    assertEqual(rangesOverlap(r(12, 20, 1, 5), r(1, 1, 1, 3)), true);
    assertEqual(rangesOverlap(r(11, 1, 11, 26), r(12, 1, 12, 31)), false);
    assertEqual(rangesOverlap(r(11, 1, 12, 5), r(12, 1, 12, 31)), true);
  });
  test('the clean demo calendar reads all 13 themes, with seasons allowed under events', async () => {
    const { themes, issues } = await demoSettings();
    assertEqual([themes.length, themes.every((t) => t.valid && t.on), issues.length], [13, true, 0]);
    assertEqual(themes.find((t) => t.name === 'Winter').cells.start, 'G22');
  });
  test('the mistakes demo raises every settings flag at the right cell', async () => {
    const { issues, settings, themes } = await demoSettings('settings-flags.csv');
    const where = (type) => ofType(issues, type).map((i) => (i.rows ? i.rows.join('+') : i.cells.join('+')));
    // Rows after the two-line Seasonal Touches label (row 18) are one less than file lines.
    assertEqual(where('tooLong'), ['C6', 'C23']);
    assertEqual(where('outOfRange'), ['C9', 'F6', 'F9']);
    assertEqual(where('missingPasscode'), ['C11']);
    assertEqual(where('badDate'), ['G23']);
    assertEqual(where('themeOverlap'), ['20+21']);
    assertEqual(where('themeOff'), ['F19']);
    assertEqual(where('duplicateTab'), ['F36']);
    // This older sheet doesn't name Teacher Picks, so it sits after Spotlight and Tab 7's genre is 8th.
    assertEqual(settings.tabOrder[7], 'Graphic Novels', 'blank Tab 7 filled');
    assertEqual(themes.find((t) => t.name === "Valentine's Day").start, { month: 2, day: 10 });
    assert(!themes.find((t) => t.name === 'Lunar New Year').valid, 'Lunar New Year skipped');
  });
  test('Theme Off only applies when Spotlight Theme is Seasonal', () => {
    const rows = [
      ['', 'Spotlight Theme', 'Auto Theme', '', 'Theme', 'On', 'Start', 'End'],
      ['', 'Chosen Theme', 'Halloween', '', 'Halloween', 'FALSE', 'Oct 1', 'Oct 31'],
    ];
    assertEqual(parseSettings(rows).issues.length, 0);
    rows[0][2] = 'Seasonal';
    assertEqual(parseSettings(rows).issues.map((i) => i.type), ['themeOff']);
  });
});

// ---------------------------------------------------------------------------
group('Flag cards (SPEC 10)', () => {
  test('cell and row references use the card format', () => {
    const [one, two, rows] = toCards([
      { type: 'blankStatus', tab: 'Books', cells: ['D31'], title: 'Fish in a Tree', value: '' },
      { type: 'missingTitleAuthor', tab: 'Books', cells: ['A5', 'B5'], row: 5, title: '', author: '' },
      { type: 'duplicate', tab: 'Books', rows: [2, 30, 41], title: 'Wonder' },
    ]);
    assertEqual(one.bottom, 'Fix this in cell D31 (Books tab)');
    assertEqual(two.bottom, 'Fix this in cells A5 and B5 (Books tab)');
    assertEqual(rows.bottom, 'Fix this in rows 2, 30 and 41 (Books tab)');
  });
  test('card ids are stable: same problem, same place, same id', () => {
    const a = { type: 'outOfRange', tab: 'Settings', cells: ['C9'] };
    assertEqual(cardId(a), cardId({ ...a, value: 'different' }));
    assert(cardId(a) !== cardId({ ...a, cells: ['C10'] }), 'different cell, different id');
  });
  test('the demo data raises every sheet-based flag type, each with a cell reference', async () => {
    const data = readSheet(parseCsv(await text('./demo/books.csv')), parseCsv(await text('./demo/settings-flags.csv')));
    const types = new Set(data.cards.map((c) => c.type));
    // Cover, summary and teacher note flags come from the catalog (Phase 3, 10), not the sheet alone.
    const lookupFlags = ['noCoverFound', 'summaryNeedsApproval', 'summaryRejected', 'checkTeacherNote'];
    for (const type of Object.keys(STRINGS.flags.names).filter((t) => !lookupFlags.includes(t))) assert(types.has(type), `missing ${type}`);
    for (const c of data.cards) assert(/^Fix this in (cell|cells|rows) /.test(c.bottom), `bad bottom on ${c.id}`);
  });
  test('card text has no em dashes and every part is filled in', async () => {
    const data = readSheet(parseCsv(await text('./demo/books.csv')), parseCsv(await text('./demo/settings-flags.csv')));
    for (const c of data.cards) {
      for (const part of [c.name, c.top, c.middle, c.bottom]) {
        assert(part && !part.includes('—'), `card ${c.id}: "${part}"`);
      }
    }
    for (const msg of Object.values(STRINGS.sheet)) assert(!msg.includes('—'), msg);
  });
});

// ---------------------------------------------------------------------------
group('Sheet link and fetching (SPEC 5)', () => {
  test('a Publish to web link gives its key; an edit link gets the edit-link message', () => {
    assertEqual(extractKey('https://docs.google.com/spreadsheets/d/e/2PACX-1vAbc_D-9/pubhtml'), { ok: true, key: '2PACX-1vAbc_D-9' });
    assertEqual(extractKey('https://docs.google.com/spreadsheets/d/e/2PACX-x/pub?gid=0&single=true&output=csv').key, '2PACX-x');
    assertEqual(extractKey('https://docs.google.com/spreadsheets/d/1AbCdEf/edit#gid=0').reason, 'editLink');
    assertEqual(extractKey('hello').reason, 'notALink');
    assertEqual(extractKey('  ').reason, 'empty');
  });
  test('tab ids are found in the pubhtml page', () => {
    const html = `items.push({name: "Books", pageUrl: "x?gid\\x3d555", gid: "555"});
      <li id="sheet-button-777"><a onclick="switchToSheet('777')">Settings</a></li>`;
    assertEqual(parseDiscoveredGids(html), ['555', '777']);
  });

  const BOOKS_CSV = `${HEADER.join(',')}\nHoles,Louis Sachar,Real Life,Shelf Only,,,\n`;
  const SETTINGS_CSV = ',Banner Title,Our Library\n';
  const respond = (body, status = 200) => Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(body) });

  test('the known tab ids are used first', async () => {
    const urls = [];
    const fetchImpl = (url) => {
      urls.push(url);
      return respond(url.includes(`gid=${TAB_GIDS.books}`) ? BOOKS_CSV : SETTINGS_CSV);
    };
    const tabs = await fetchTabs('KEY', { fetchImpl, now: 1 });
    assertEqual([tabs.discovered, urls.length, tabs.booksRows[1][0]], [false, 2, 'Holes']);
    assert(urls[0].endsWith('&t=1'), 'cache-busting parameter added');
  });
  test('if the known ids fail, tabs are discovered and recognised by their content', async () => {
    const fetchImpl = (url) => {
      if (url.includes('pubhtml')) return respond('gid: "777" ... gid: "555"');
      if (url.includes('gid=555')) return respond(BOOKS_CSV);
      if (url.includes('gid=777')) return respond(SETTINGS_CSV);
      return respond('Bad request', 400);
    };
    const tabs = await fetchTabs('KEY', { fetchImpl });
    assertEqual([tabs.discovered, tabs.gids], [true, { books: '555', settings: '777' }]);
  });
  test('a sign-in page instead of CSV counts as the wrong tab', async () => {
    const fetchImpl = (url) => (url.includes('pubhtml')
      ? respond('no tabs here')
      : respond('<!DOCTYPE html><html>Sign in</html>'));
    await assertRejects(fetchTabs('KEY', { fetchImpl }), (e) => e.code === 'tabsNotFound');
  });
  test('an unpublished sheet and a network failure give different errors', async () => {
    await assertRejects(fetchTabs('KEY', { fetchImpl: () => respond('', 404) }), (e) => e.code === 'notPublished');
    await assertRejects(fetchTabs('KEY', { fetchImpl: () => Promise.reject(new TypeError('Failed to fetch')) }), (e) => e instanceof SheetError && e.code === 'network');
  });

  const goodTabs = () => ({ booksRows: parseCsv(BOOKS_CSV), settingsRows: parseCsv(SETTINGS_CSV), gids: null, discovered: false });

  test('after a good sync, a failed sync keeps the last data', async () => {
    let fail = false;
    const errors = [];
    const sync = createSheetSync({
      load: async () => { if (fail) throw new SheetError('network'); return goodTabs(); },
      onError: (e) => errors.push(e.code),
      intervalMs: 1e9,
    });
    await sync.start();
    sync.stop();
    fail = true;
    await sync.refreshNow();
    assertEqual([sync.state.data.settings.bannerTitle, errors, sync.state.lastError.code], ['Our Library', ['network'], 'network']);
  });
  test('Refresh Now while a sync is running does not start a second fetch', async () => {
    let calls = 0;
    const sync = createSheetSync({ load: async () => { calls += 1; await new Promise((r) => setTimeout(r, 20)); return goodTabs(); } });
    await Promise.all([sync.refreshNow(), sync.refreshNow()]);
    assertEqual(calls, 1);
  });
});
