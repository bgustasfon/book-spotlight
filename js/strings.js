// Every piece of on-screen text lives here so wording can change in one place (SPEC 15).
// No em dashes. Student text is short and warm; adult text is plain and specific.

// "2", "2 and 5", "2, 5 and 9"
export function listJoin(items) {
  const a = items.map(String);
  if (a.length <= 1) return a.join('');
  return `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
}

export const STRINGS = {
  // Phase 11: the heading on the Author Spotlight easel, above the author's name.
  scene: {
    meetTheAuthor: 'Meet the Author',
  },
  credits: {
    button: 'Art by',
    title: 'Art by',
    intro: 'Student artists drew the art on this kiosk.',
    close: 'Close',
    line: (names, piece) => `${names}, ${piece}`,
    and: 'and',
    spotlight: 'Spotlight page',
    room: (genre) => `${genre} room`,
    touches: (theme) => `${theme} decorations`,
    season: (theme) => `${theme} Spotlight page`,
    shared: 'Empty spots',
  },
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
      noCoverFound: 'No Cover Found',
      summaryNeedsApproval: 'Summary Needs Approval',
      summaryRejected: 'Summary Rejected',
      checkTeacherNote: 'Check Teacher Note',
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
      noCoverFound: ({ why }) => (why === 'linkFailed'
        ? "The cover link didn't load. Check it's shared as Anyone with the link."
        : 'Paste an image link in Cover Link, shared as Anyone with the link.'),
      summaryNeedsApproval: ({ why, count }) => {
        if (why === 'none') return 'No summary was found. Type one in the Summary column.';
        return count === 1
          ? 'Approve it in Summaries to Review, or type your own summary in the sheet.'
          : 'Approve them in Summaries to Review, or type your own summaries in the sheet.';
      },
      summaryRejected: 'Type a new summary in the Summary column.',
      checkTeacherNote: ({ why }) => (why === 'long'
        ? 'Shorten it to one or two sentences so it fits on the open book.'
        : 'Read it, then change it if a student should not see it.'),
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
      themeOff: ({ theme, missing }) => (missing
        ? `The Chosen Theme, ${theme}, isn't in the Theme Calendar, so the Spotlight page shows No Theme.`
        : `The Chosen Theme, ${theme}, is turned off, so the Spotlight page shows No Theme.`),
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
      noCoverFound: ({ title, why }) => (why === 'linkFailed'
        ? `The cover link for "${title}" didn't load, so it shows a plain cover.`
        : `No cover was found for "${title}", so it shows a plain cover.`),
      summaryNeedsApproval: ({ title, why, count }) => {
        if (why === 'none') return `"${title}" has no summary, so it is off the shelves.`;
        return count === 1 ? '1 summary needs approval.' : `${count} summaries need approval.`;
      },
      summaryRejected: ({ title }) => `The summary for "${title}" was turned down, so it is off the shelves.`,
      checkTeacherNote: ({ title, why }) => (why === 'long'
        ? `The teacher note for "${title}" is too long to fit.`
        : `The teacher note for "${title}" has a web address or a word to check. Students can see it now.`),
    },
    where: {
      cell: (cells, tab) => (cells.length === 1
        ? `Fix this in cell ${cells[0]} (${tab} tab)`
        : `Fix this in cells ${listJoin(cells)} (${tab} tab)`),
      rows: (rows, tab) => `Fix this in rows ${listJoin(rows)} (${tab} tab)`,
      // The one "summaries need approval" card points at the panel, not a cell.
      review: 'Open Summaries to Review in the teacher panel.',
    },
  },

  // Students: shelves, bookmarks and the open book (SPEC 7.3, 7.4).
  shelf: {
    spotlightTab: 'Spotlight',
    surpriseMe: 'Surprise Me',
    nextPage: 'Next Page',
    previousPage: 'Previous Page',
    firstPage: 'First Page',
    nextPageLabel: (page, count) => `Next page of shelves. Showing page ${page} of ${count}.`,
    backPageLabel: (page, count) => `Back to page 1 of shelves. Showing page ${page} of ${count}.`,
    bookmarksLabel: 'Shelves',
    openBookLabel: (title, author) => `${title} by ${author}`,
    emptySpotLabel: (saying) => `Empty spot: ${saying}`,
    newRibbon: 'New',
    surpriseRibbon: 'Surprise Pick',
  },

  // Empty spot sayings when the sheet's Saying 1 to 5 are all blank (SPEC 8.10).
  sayings: {
    general: ['Coming Soon', 'More to Come'],
    sports: ['Next Season'],
  },

  openBook: {
    close: 'Close',
    by: (author) => `by ${author}`,
    rating: (n) => `${n} out of 5 stars`,
    pages: (n) => `${n} pages`,
    published: (year) => `Published ${year}`,
    recommendations: 'If you like this, try...',
    teacherPick: (name) => `Recommended by ${name}`,
  },

  // Teacher panel (SPEC 11). Adult-facing: plain and specific, and says where to fix things.
  panel: {
    label: 'Teacher panel',
    units: { min: 'min', h: 'h' },
    title: 'Teacher panel',
    close: 'Close panel',
    back: 'Back',
    noSheet: 'No sheet connected',
    noSheetHint: 'Students see the getting ready screen until a sheet is connected.',
    openSetup: 'Open Setup',
    setup: 'Setup',
    check: (n) => `Things to Check (${n})`,
    review: (n) => `Summaries to Review (${n})`,
    newBadge: 'New',
    setupHint: 'Connect the sheet and check connections.',
    checkHint: 'Problems found in the sheet, and how to fix them.',
    reviewHint: 'Approve found summaries before their books show.',
    ratings: (n) => `Find Ratings (${n})`,
    ratingsHint: 'Books with no stars yet, and where to find some.',
    switches: 'Switches',
    switchesHint: 'Saved on this kiosk only. Sheet changes never reset them.',
    sound: 'Sound',
    on: 'On',
    off: 'Off',
    volume: 'Volume',
    soundLater: 'Page-flip and whoosh sounds play when books open and close.',
    refreshNow: 'Refresh Now',
    refreshing: 'Refreshing...',
    refreshHint: 'Loads the sheet again right away.',
    pause: 'Pause Rotation',
    pauseOff: (min) => `Stops Shelf Refresh and surprise pick changes for ${min} minutes.`,
    pauseOn: (left) => `Paused, ${left} left. Tap to resume now.`,
    fullScreen: 'Full Screen',
    fullScreenHint: 'Hides the browser bars. Tap again after the kiosk restarts, as reloading leaves full screen.',
    fullScreenFailed: 'The browser said no. Press F11 instead.',
    clearRibbons: 'Clear New Ribbons',
    clearRibbonsHint: 'Takes the New ribbon off every book in the sheet now.',
    clearRibbonsSure: 'Are you sure? Every book in the sheet now will lose its New ribbon.',
    clearRibbonsYes: 'Yes, clear them',
    clearRibbonsDone: 'New ribbons cleared.',
    cancel: 'Cancel',
    keypad: {
      title: 'Enter the passcode',
      locked: (sec) => `Too many tries. Try again in ${sec} seconds.`,
      wrong: "That's not the passcode.",
      delete: 'Delete',
    },
    setupPage: {
      template: 'Create a Template',
      templateHint: 'Opens a copy of the Book Spotlight sheet in Google Sheets, ready to fill in.',
      templateMissing: "The template link isn't set up yet. Until it is, make a copy of the master sheet in Google Sheets.",
      stepsTitle: 'Publish your sheet',
      steps: [
        'In your sheet, open File, then Share, then Publish to web.',
        'Choose Entire Document.',
        'Tick Automatically republish when changes are made.',
        'Click Publish, then copy the link.',
        'Paste the link below and tap Connect.',
      ],
      paste: 'Paste the Publish to web link here',
      connect: 'Connect',
      connecting: 'Connecting...',
      connected: (n) => `Connected. Found ${n} ${n === 1 ? 'book' : 'books'}.`,
      checkTitle: 'Check connections',
      check: 'Check connections',
      checking: 'Checking...',
      sources: {
        sheet: 'Your Google Sheet',
        openLibrary: 'Open Library search',
        openLibraryCovers: 'Open Library covers',
        wikipedia: 'Wikipedia covers',
        itunes: 'Apple Books covers',
        googleBooks: 'Google Books (optional)',
      },
      status: {
        checking: 'Checking',
        working: 'Working',
        blocked: 'Blocked or offline',
        busy: 'Busy, try later',
        placeholder: 'Sends blank covers',
        skipped: 'No sheet connected',
      },
      statusTitle: 'Connection',
      lastSynced: (time) => `Last synced at ${time}.`,
      neverSynced: 'Not synced yet.',
      syncFailed: (time) => `The last try at ${time} didn't work, so the kiosk is showing the books it loaded before.`,
      sheetKey: (key) => `Connected sheet: ${key}`,
      demo: 'Showing demo books, because the address ends in ?demo=1. Connecting a sheet switches to your books.',
      disconnect: 'Disconnect',
      disconnectSure: 'Disconnect this sheet? Students will see the getting ready screen until a sheet is connected again.',
      disconnectYes: 'Yes, disconnect',
    },
    checkPage: {
      title: 'Things to Check',
      none: 'Nothing to check. Everything in the sheet looks good.',
      position: (i, n) => `${i} of ${n}`,
      prev: 'Previous',
      next: 'Next',
      openReview: 'Open Summaries to Review',
    },
    reviewPage: {
      title: 'Summaries to Review',
      none: 'No summaries are waiting. New books with a found summary will show up here.',
      careful: 'Read this one carefully.',
      from: (source) => `Found on ${source}`,
      approve: 'Approve',
      reject: 'Turn down',
    },
    ratingsPage: {
      title: 'Find Ratings',
      none: 'Every book on the shelves has stars. Books with no rating will show up here.',
      lead: 'This book has no star rating yet. You can add one from your own computer:',
      step1: (site) => `Go to ${site} and search for:`,
      step2: 'Open the book\'s review and find its rating, out of 5 stars.',
      step3: (cell) => (cell ? `Type that number in cell ${cell} (Books tab) of the Google Sheet.` : 'Type that number in the Star Rating column of the Google Sheet.'),
      after: 'It shows on the kiosk at the next sync. Tap Refresh Now to see it straight away.',
      link: 'Full link:',
    },
  },

  // No sheet connected yet (SPEC 5.3).
  notReady: {
    title: 'Book Spotlight is getting ready. Check back soon!',
    adults: 'Adults: hold the top right corner for 5 seconds to connect the sheet.',
  },

  // Corner label on a placeholder background, until Claude's art arrives in Phase 6.
  placeholder: (name) => `Placeholder: ${name}`,

  // ?grid=1 overlay labels (for Brad, lining up art).
  grid: {
    sign: 'Sign area',
    bottomBar: 'Bottom bar',
    slot: (n) => `Slot ${n}`,
    standLine: (y) => `Stand line y = ${y}`,
  },
};
