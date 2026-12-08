// Every piece of on-screen text lives here so wording can change in one place (SPEC 15).
// No em dashes. Student text is short and warm; adult text is plain and specific.

// "2", "2 and 5", "2, 5 and 9"
export function listJoin(items) {
  const a = items.map(String);
  if (a.length <= 1) return a.join('');
  return `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
}

export const STRINGS = {
  defaultBannerTitle: 'Book Spotlight',

  // Shown in demo mode so nobody mistakes sample books for the real collection.
  demoBadge: 'Demo books',

  // Connecting the sheet (SPEC 5.1, 5.2). Shown to adults in Setup.
  sheet: {
    editLink: "That's the sheet's edit link. Please use the link from File, Share, Publish to web.",
    notALink: "That doesn't look like a Publish to web link. In the sheet, use File, Share, Publish to web, then copy the link.",
    connectionError: 'Check that the sheet is published, and that you copied the Publish to web link.',
    republishDelay: 'Changes in the sheet can take up to about 5 minutes to reach the kiosk.',
  },

  // Things to Check cards (SPEC 10). Top: the problem. Middle: how to fix it. Bottom: where.
  flags: {
    names: {
      missingTitleAuthor: 'Missing Title or Author',
      missingGenre: 'Missing Genre',
      blankStatus: 'Blank Status',
      duplicate: 'Duplicate',
      tooManyGenres: 'Too Many Genres',
      spellingError: 'Spelling Error',
      duplicateTab: 'Duplicate Tab',
      themeOverlap: 'Theme Overlap',
      themeOff: 'Theme Off',
      badDate: 'Bad Date',
      tooLong: 'Too Long',
      outOfRange: 'Out of Range',
      missingPasscode: 'Missing Passcode',
    },
    middle: {
      missingTitleAuthor: 'Fill in both Title and Author.',
      missingGenre: 'Pick at least one genre.',
      blankStatus: 'Pick a Status from the dropdown.',
      duplicate: 'Set one of them to Hidden.',
      tooManyGenres: 'Remove the extras.',
      spellingError: 'Pick it from the dropdown.',
      duplicateTab: 'Pick a different genre in this row.',
      themeOverlap: "Fix the dates so they don't overlap.",
      themeOff: 'Tick its On box, or pick another theme.',
      badDate: 'Write it like Aug 1.',
      tooLong: 'Shorten it.',
      outOfRange: 'Click the cell to see its limit, then fix it.',
      missingPasscode: 'Enter a 4-digit passcode.',
    },
    top: {
      missingTitleAuthor: ({ title, author, row }) => {
        if (title) return `"${title}" has no author, so it is off the shelves.`;
        if (author) return `A book by ${author} has no title, so it is off the shelves.`;
        return `The book in row ${row} has no title or author, so it is off the shelves.`;
      },
      missingGenre: ({ title }) => `"${title}" has no genre.`,
      blankStatus: ({ title, value }) => (value
        ? `"${title}" has a Status the kiosk doesn't know ("${value}"). It is treated as Shelf Only.`
        : `"${title}" has no Status. It is treated as Shelf Only.`),
      duplicate: ({ title, rows }) => `"${title}" is in the sheet ${rows.length} times. Only the first one is shown.`,
      tooManyGenres: ({ title, count }) => `"${title}" has ${count} genres. Only the first 3 are used.`,
      spellingError: ({ title, tokens }) => {
        const parts = tokens.map((t) => (t.genre
          ? `"${t.token}" was read as ${t.genre}`
          : `"${t.token}" isn't a genre and was left out`));
        return `Genre spelling for "${title}": ${parts.join(', and ')}.`;
      },
      duplicateTab: ({ genre, tabNumber }) => `${genre} is in Tab Order twice. Tab ${tabNumber} got a different genre.`,
      themeOverlap: ({ themes }) => `${themes[0]} and ${themes[1]} overlap. The shorter one shows.`,
      themeOff: ({ theme }) => `The Chosen Theme, ${theme}, is turned off, so the Spotlight page shows No Theme.`,
      badDate: ({ theme, value }) => (value
        ? `The ${theme} date "${value}" can't be read, so ${theme} is skipped.`
        : `A ${theme} date is blank, so ${theme} is skipped.`),
      tooLong: ({ label, max }) => `${label} is longer than ${max} characters, so it is shortened.`,
      outOfRange: ({ label, value, min, max, used, why }) => {
        if (why === 'notNumber') {
          return value
            ? `${label} is "${value}", which isn't a number. Using the default, ${used}.`
            : `${label} is blank. Using the default, ${used}.`;
        }
        return `${label} is ${value}, but it must be ${min} to ${max}. Using ${used}.`;
      },
      missingPasscode: () => "Passcode Lock is on, but the passcode isn't 4 digits. The panel opens without one.",
    },
    where: {
      cell: (cells, tab) => (cells.length === 1
        ? `Fix this in cell ${cells[0]} (${tab} tab)`
        : `Fix this in cells ${listJoin(cells)} (${tab} tab)`),
      rows: (rows, tab) => `Fix this in rows ${listJoin(rows)} (${tab} tab)`,
    },
  },

  // ?grid=1 overlay labels (for Brad, lining up art).
  grid: {
    sign: 'Sign area',
    bottomBar: 'Bottom bar',
    slot: (n) => `Slot ${n}`,
    standLine: (y) => `Stand line y = ${y}`,
  },
};
