// Fixed constants for the whole kiosk. Layout numbers are stage pixels (SPEC 7).
// Slots are the same on every page and every scene: never change them per scene.

export const STAGE = { width: 1920, height: 1080 };

export const BOOK = { width: 160, height: 240 };

// Column centres and row book-bottoms (the stand lines surfaces sit on).
export const COLUMNS_X = [640, 960, 1280];
export const ROW_BOTTOMS_Y = [380, 645, 910];

export const SIGN_AREA = { x: 560, y: 30, width: 800, height: 110 };
export const BOTTOM_BAR = { x: 0, y: 930, width: 1920, height: 150 };

// Surfaces are scaled to this width, centred on the stage.
export const SURFACE = { width: 1000, centreX: 960 };

// The invisible corner that opens the teacher panel (SPEC 11.1).
export const PANEL_CORNER = { size: 140, holdMs: 5000 };

// Slot rectangles, numbered 0 to 8 left to right, top to bottom.
export const SLOTS = ROW_BOTTOMS_Y.flatMap((bottom, row) =>
  COLUMNS_X.map((cx, col) => ({
    index: row * COLUMNS_X.length + col,
    row,
    col,
    x: cx - BOOK.width / 2,
    y: bottom - BOOK.height,
    width: BOOK.width,
    height: BOOK.height,
  })),
);

// Tab gids in the master Google Sheet (uploaded 2026-12-09). "Make a copy" keeps them, so copies
// are found on the first try; any other sheet is still found by discovery (sheet.js).
export const TAB_GIDS = {
  books: '1333921074',
  settings: '937124872',
  howTo: '481967446',
};

// The blank master sheet. Keep it empty: Create a Template copies it exactly, books and all.
export const TEMPLATE_COPY_URL = 'https://docs.google.com/spreadsheets/d/1ZN9wiRG6a14tEbOBR1q4h9-ujZ5inaOXdgTb8mIl7JU/copy';

export const STORAGE_PREFIX = 'bookspotlight:';

export const TIMINGS = {
  sheetPollMs: 5 * 60 * 1000,
};

// The only network destinations the kiosk may call (CLAUDE.md, SPEC 5.2 and 6.1).
export const SOURCES = {
  sheetCsv: (key, gid) =>
    `https://docs.google.com/spreadsheets/d/e/${key}/pub?gid=${gid}&single=true&output=csv`,
  sheetPubHtml: (key) => `https://docs.google.com/spreadsheets/d/e/${key}/pubhtml`,
  openLibrarySearch: (title, author) =>
    `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&author=${encodeURIComponent(author)}` +
    '&limit=5&fields=key,title,author_name,cover_i,first_publish_year,number_of_pages_median,ratings_average,ratings_count',
  openLibraryWork: (key) => `https://openlibrary.org${key}.json`,
  openLibraryCover: (coverId) => `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`,
  wikipedia: (title, author) =>
    'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search' +
    `&gsrsearch=${encodeURIComponent(`${title} ${author} novel`)}&gsrlimit=1&prop=pageimages&piprop=original`,
  itunes: (title, author) =>
    `https://itunes.apple.com/search?term=${encodeURIComponent(`${title} ${author}`)}&media=ebook&limit=5`,
  // key: the optional Google Books key from the Settings tab (Phase 9.7). Limit it to the kiosk's address.
  googleBooks: (title, author, key = '') =>
    `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(title)}+inauthor:${encodeURIComponent(author)}`
    + (key ? `&key=${encodeURIComponent(key)}` : ''),
};
