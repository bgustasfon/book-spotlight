// Books tab: header matching, row validation and genre matching (SPEC 3.2, 4.1).
// Pure functions: rows in, books and issues out. flags.js turns issues into cards.

import { cellRef } from './csv.js';

// The librarian's 15 genres (Phase 9, Novels in Verse added in Phase 11), in her dropdown order,
// which is also the default tab order.
export const GENRES = [
  'Adventure & Fantasy',
  'Sci-Fi',
  'Mystery & Thrillers',
  'Horror',
  'Realistic Fiction',
  'Graphic Novels',
  'Romance',
  'Sports',
  'Historical Fiction',
  'Humor',
  'Manga',
  'Dystopian',
  'Supernatural',
  'Non-Fiction',
  'Novels in Verse',
];

// Teacher Picks (Phase 10): not a genre. A book is on it when the Teacher Pick column has a name.
// It has a tab of its own, which sits in Settings' Tab rows like a genre.
export const TEACHER_PICKS = 'Teacher Picks';
const TEACHER_PICKS_NAMES = ['teacher picks', 'teacher pick', 'teacher recommendations', 'teacher recommendation'];
export const isTeacherPicksName = (text) => TEACHER_PICKS_NAMES.includes(String(text ?? '').trim().toLowerCase());

// Phase 11: three more tabs that are not genres (Brad 2026-12-11).
//   New to SGMS: the 18 newest books (lowest rows on the Books tab are newest); the 6 newest always show.
//   Author Spotlight: every book by the author typed in Settings; no name, no tab.
//   Monthly Read: books marked in the Monthly Read column.
export const NEW_TO_SGMS = 'New to SGMS';
export const AUTHOR_SPOTLIGHT = 'Author Spotlight';
export const MONTHLY_READ = 'Monthly Read';
/** Tabs that are not genres, in their default order after the genres (Teacher Picks sits after Spotlight). */
export const SPECIAL_TABS = [TEACHER_PICKS, NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ];
const SPECIAL_NAMES = new Map([
  ...TEACHER_PICKS_NAMES.map((n) => [n, TEACHER_PICKS]),
  ['new to sgms', NEW_TO_SGMS], ['new books', NEW_TO_SGMS], ['new arrivals', NEW_TO_SGMS],
  ['author spotlight', AUTHOR_SPOTLIGHT],
  ['monthly read', MONTHLY_READ], ['monthly reads', MONTHLY_READ], ['monthly special', MONTHLY_READ],
]);
/** A Tab row's text -> one of SPECIAL_TABS, or null. */
export const specialTabFromName = (text) => SPECIAL_NAMES.get(String(text ?? '').trim().toLowerCase()) ?? null;

/** Monthly Read column: Yes (or a tick, X or TRUE) puts the book on the Monthly Read tab. */
export const isMarked = (text) => ['yes', 'y', 'true', 'x', '\u2713', '\u2714'].includes(String(text ?? '').trim().toLowerCase());

// The first eight genres had three different names. Sheets that still use them keep working,
// with no flag: the old name simply means the new genre.
export const GENRE_ALIASES = {
  'Scary Stories': 'Horror',
  'Real Life': 'Realistic Fiction',
  'True Stories': 'Non-Fiction',
};

export const STATUSES = ['Spotlight + Shelf', 'Shelf Only', 'Hidden'];

// Header text before the first "(" identifies the column, so the hint text can change.
const HEADER_KEYS = {
  title: 'title',
  author: 'author',
  genres: 'genres',
  status: 'status',
  'cover link': 'coverLink',
  summary: 'summary',
  'star rating': 'rating',
  'teacher pick': 'teacherPick',
  'why i recommend it': 'teacherNote',
  'monthly read': 'monthlyRead',
};
export const BOOK_FIELDS = Object.values(HEADER_KEYS);

const headerName = (text) => String(text ?? '').split('(')[0].trim().toLowerCase();

// Returns { title: 0, author: 1, ... } for the columns found.
export function mapHeaders(headerRow = []) {
  const map = {};
  headerRow.forEach((text, i) => {
    const key = HEADER_KEYS[headerName(text)];
    if (key && map[key] === undefined) map[key] = i;
  });
  return map;
}

// Used by sheet.js to recognise the Books tab when gids have to be discovered.
export function isBooksHeader(headerRow) {
  const map = mapHeaders(headerRow);
  return map.title !== undefined && map.author !== undefined;
}

// Lowercase, drop the word "and", then drop spaces, punctuation and "&".
export function normaliseGenre(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\band\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Titles and authors: case, spacing and punctuation never make two books different.
export function normaliseName(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function editDistance(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = above;
    }
  }
  return prev[b.length];
}

const GENRE_NORMS = [
  ...GENRES.map((g) => [normaliseGenre(g), g]),
  ...Object.entries(GENRE_ALIASES).map(([old, g]) => [normaliseGenre(old), g]),
];

/** A genre name or an old alias, typed exactly (case, spaces and "&" aside), or null. */
export function genreFromName(text) {
  const n = normaliseGenre(text);
  return n ? GENRE_NORMS.find(([norm]) => norm === n)?.[1] ?? null : null;
}

// { genre, how: 'exact' | 'fuzzy' } or null. Fuzzy allows up to 2 edits (SPEC 4.1 rule 3).
export function matchGenre(token) {
  const n = normaliseGenre(token);
  if (!n) return null;
  const exact = GENRE_NORMS.find(([norm]) => norm === n);
  if (exact) return { genre: exact[1], how: 'exact' };
  let best = null;
  for (const [norm, genre] of GENRE_NORMS) {
    const d = editDistance(n, norm);
    if (d <= 2 && (!best || d < best.d)) best = { genre, d };
  }
  return best ? { genre: best.genre, how: 'fuzzy' } : null;
}

export function matchStatus(text) {
  const n = String(text ?? '').toLowerCase().replace(/\s+/g, '');
  return STATUSES.find((s) => s.toLowerCase().replace(/\s+/g, '') === n) ?? null;
}

// Typed ratings count only if they are a number from 1 to 5 (rule 9).
export function parseRating(text) {
  const t = String(text ?? '').trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : null;
}

export const bookKey = (title, author) => `${normaliseName(title)}|${normaliseName(author)}`;

/**
 * rows: CSV rows including the header row.
 * Returns { entries, books, issues }.
 *   entries: every non-blank row with its state ('ok', 'missing', 'hidden', 'duplicate').
 *   books:   the entries whose state is 'ok' (may still have no genre; see SPEC 4.3).
 */
export function parseBooks(rows) {
  const issues = [];
  const entries = [];
  const [header = [], ...body] = rows;
  const cols = mapHeaders(header);
  const firstRowFor = new Map();

  body.forEach((cells, i) => {
    const rowIndex = i + 1; // 0-based into rows; the header is index 0
    const row = rowIndex + 1; // what the librarian sees in the sheet
    const raw = {};
    const ref = {};
    for (const field of BOOK_FIELDS) {
      const c = cols[field];
      raw[field] = c === undefined ? '' : String(cells[c] ?? '').trim();
      ref[field] = c === undefined ? null : cellRef(rowIndex, c);
    }

    // Rule 1: fully blank rows are spacing, not mistakes.
    if (BOOK_FIELDS.every((f) => raw[f] === '')) return;

    const entry = {
      row,
      cells: ref,
      title: raw.title,
      author: raw.author,
      genres: [],
      status: 'Shelf Only',
      coverLink: raw.coverLink,
      summary: raw.summary,
      rating: parseRating(raw.rating),
      // Typed by a teacher, so shown as written with no approval step. A note with no name is ignored.
      teacherPick: raw.teacherPick,
      teacherNote: raw.teacherPick ? raw.teacherNote : '',
      monthlyRead: isMarked(raw.monthlyRead),
      key: bookKey(raw.title, raw.author),
      state: 'ok',
      raw,
    };
    entries.push(entry);

    // Hidden rows are checked first and raise nothing: hiding a book is how the
    // librarian clears its cards (see DECISIONS 2026-12-08).
    const status = matchStatus(raw.status);
    if (status === 'Hidden') {
      entry.status = 'Hidden';
      entry.state = 'hidden';
      return;
    }

    // Rule 2
    if (!raw.title || !raw.author) {
      entry.state = 'missing';
      const missingCells = [!raw.title && ref.title, !raw.author && ref.author].filter(Boolean);
      issues.push({ type: 'missingTitleAuthor', tab: 'Books', cells: missingCells, row, title: raw.title, author: raw.author });
      return;
    }

    // Rule 3: genre tokens
    const misspelled = [];
    const genres = [];
    raw.genres.split(',').map((t) => t.trim()).filter(Boolean).forEach((token) => {
      const match = matchGenre(token);
      if (!match) {
        misspelled.push({ token, genre: null });
        return;
      }
      if (match.how === 'fuzzy') misspelled.push({ token, genre: match.genre });
      if (!genres.includes(match.genre)) genres.push(match.genre);
    });
    if (misspelled.length) {
      issues.push({ type: 'spellingError', tab: 'Books', cells: [ref.genres], row, title: raw.title, tokens: misspelled });
    }

    // Rule 4
    if (genres.length > 3) {
      issues.push({ type: 'tooManyGenres', tab: 'Books', cells: [ref.genres], row, title: raw.title, count: genres.length, kept: genres.slice(0, 3) });
      genres.length = 3;
    }
    entry.genres = genres;

    // Rule 5: Spotlight + Shelf books without a genre may still go on the Spotlight page (4.3).
    if (!genres.length) {
      issues.push({ type: 'missingGenre', tab: 'Books', cells: [ref.genres], row, title: raw.title });
    }

    // Rule 6
    if (status) {
      entry.status = status;
    } else {
      issues.push({ type: 'blankStatus', tab: 'Books', cells: [ref.status], row, title: raw.title, value: raw.status });
    }

    // Rule 8: the first row wins.
    if (firstRowFor.has(entry.key)) {
      entry.state = 'duplicate';
      const first = firstRowFor.get(entry.key);
      const existing = issues.find((x) => x.type === 'duplicate' && x.key === entry.key);
      if (existing) existing.rows.push(row);
      else issues.push({ type: 'duplicate', tab: 'Books', key: entry.key, rows: [first.row, row], title: first.title });
      return;
    }
    firstRowFor.set(entry.key, entry);
  });

  return { entries, books: entries.filter((e) => e.state === 'ok'), issues };
}
