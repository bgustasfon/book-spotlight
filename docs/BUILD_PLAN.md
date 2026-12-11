# Book Spotlight: Build Plan

Build one phase at a time. At the end of each phase: run `tests.html`, check the list below, write any decisions in `docs/DECISIONS.md`, then stop and summarise for Brad. Do not start the next phase until he says go.

Section numbers refer to `docs/SPEC.md`.

---

## Phase 0: Scaffold and connection test

**Goal:** a running skeleton, and proof that the network calls work from GitHub Pages behind a school filter.

- Create the file structure from `CLAUDE.md`, `index.html`, `config.js`, `storage.js`, `strings.js` and an empty `tests.html`.
- Build the 1920 x 1080 scaled stage (7.1) with the `?grid=1` overlay showing slots, sign area and bottom bar.
- Add demo CSVs in `/demo` that mirror the real sheet: at least 20 books across all genres and statuses, plus deliberate problems (a missing author, a misspelled genre, 4 genres, a duplicate, a blank status) and a Settings CSV in the real card layout.
- Add a temporary `connection-test.html` that tries every network call in 5.2 and 6.1 and shows "Working" or "Blocked" for each.

**Done when**

- [x] The stage scales correctly at 1920 x 1080, 1366 x 768 and a non-16:9 window.
- [x] `?grid=1` shows the layout regions.
- [x] The connection test runs from GitHub Pages. Report the results to Brad, including whether published-sheet CSV fetches work and whether the known tab gids survive "Make a copy".

---

## Phase 1: Reading the sheet

**Goal:** the kiosk understands the sheet completely, with no visuals yet beyond a debug view.

- `sheet.js`: link validation and key extraction, CSV fetching with known gids and discovery fallback, 5-minute polling, Refresh Now hook (5).
- A robust CSV parser (quoted fields, commas and newlines inside quotes).
- `books.js`: every rule in 4.1, with row numbers and column letters kept.
- `settings.js`: label scanning, defaults, limits, clamping, Theme Calendar block, Tab Order fill-in (3.3, 4.2).
- `flags.js`: detection for every sheet-based flag in section 10, with card text and cell references.
- A temporary debug page listing parsed books, settings and flags.
- `?demo=1` uses the demo CSVs.

**Done when**

- [x] Every rule in sections 4.1 and 4.2 has a passing test.
- [x] Every sheet-based flag in section 10 is detected from the demo data, with the correct cell reference.
- [x] Settings labels with grey default text and line breaks are read correctly.
- [x] A real published sheet connects and parses.

---

## Phase 2: Shelves and the open book

**Goal:** students can browse.

- Render the scene placeholder, sign text (Banner Title), the 3 by 3 grid and the bottom bar (7.2, 7.3).
- Spotlight page and genre tabs with basic composition from S and G (8.2, 8.3), without refresh or surprise picks yet.
- Bottom bar: Spotlight, genres in Tab Order that have visible books, Surprise Me at the end, with hover and press spotlight effects.
- Stand-in covers for every book (6.3) for now.
- Open book view with dim backdrop, slide out and back, X and tap-outside close (7.4).
- Idle Reset and Open Book Auto-Close (8.8).
- Empty spots in empty slots with sayings (8.10): the shared folded paper tent card, with its paper airplane tap animation, the global cooldown and the wiggle. Use CSS and the Web Animations API, with a fade or wiggle fallback under Reduced Motion.
- No sheet connected screen (5.3).

**Done when**

- [x] Every genre tab shows only its books; tabs with no visible books are hidden.
- [x] Books never move position between pages; only the scenery changes.
- [x] Rapid tapping cannot open two books or break the view.
- [x] Idle timers return to the Spotlight page.

---

## Phase 3: Book lookup and summaries

**Goal:** real covers, summaries and details.

- `lookup.js`: Open Library, then Wikipedia and iTunes for covers, optional Google Books with auto-disable (6.1).
- Sheet overrides, including the Google Drive link conversion (6.2).
- Caching, concurrency limit and gentle pacing.
- Summary cleaning, approval keys, rejection, and the visibility rule (4.3, 6.4).
- Open book view shows real cover, summary, rating, pages and year when available.

**Done when**

- [x] Typed Cover Link, Summary and Star Rating always win.
- [x] A book with an unapproved auto summary is not visible.
- [x] A changed summary needs re-approval.
- [x] Missing covers show the stand-in and raise No Cover Found.
- [x] Reloading the page does not repeat lookups for cached books.

---

## Phase 4: Teacher panel

**Goal:** the librarian can set up and manage the kiosk without touching code.

- Corner hold gesture, passcode keypad with lockout, Missing Passcode fallback (11.1).
- Main screen with live counts, unseen badges, No sheet connected banner, switches (11.3).
- Setup page: Template link, steps, paste and Connect, Check connections, Last synced, Disconnect (11.4).
- Things to Check carousel with seen tracking and the combined summaries card (10, 11.5).
- Summaries to Review carousel with check and X (11.6).
- The owl and Owl Alert (11.2).
- Sound switch and volume, Refresh Now, Clear New Ribbons.

**Done when**

- [x] A brand-new kiosk can be connected from the panel alone.
- [x] Counts update live: approving drops the review count immediately; fixing the sheet drops the flag count on the next sync.
- [x] The owl appears only when something is unseen and Owl Alert is TRUE.
- [x] Switches survive a sheet sync and a page reload.

---

## Phase 5: Rotation, surprise picks and the extras

**Goal:** the shelves stay fresh on their own.

- Fairness tracking (8.6).
- Surprise picks: periods aligned to midnight, chance roll, random slot, ribbon, the two arrival animations (spotlight drop, slide and bounce) and the Surprise Pick Animations and Reduced Motion rules (8.4).
- Shelf Refresh with all eligibility and timing rules, including the 15-second wait after a book closes and never swapping the last-closed book (8.5).
- Pause Rotation with Pause Length and early un-pause (8.7).
- The New ribbon with the fresh-kiosk rule and Clear New Ribbons (8.11).
- Recommendations strip (8.9).
- Surprise Me sweep and idle wiggle (8.8).

**Done when**

- [x] With exactly 9 Spotlight + Shelf books and some Shelf Only books, the Spotlight page still refreshes.
- [x] A genre tab with 9 or fewer books never refreshes.
- [x] The surprise pick never changes mid-period and is never swapped out by Shelf Refresh.
- [x] Opening and closing books repeatedly delays refresh as specified.
- [x] Recommendations prefer books not on screen.
- [x] Tests cover the slot logic using a fake clock.

---

## Phase 6: Scenes, themes and Claude's art

**Goal:** every genre room and the No Theme Spotlight page look finished, with Claude-drawn SVG art that students can replace piece by piece.

- Scenes registry for the No Theme scene, the eight genre rooms and the 13 seasonal scenes (9.4). Seasonal entries hold their palettes and touch names but no art yet (Phase 8).
- Theme resolution for Auto Theme, No Theme and Seasonal, re-checked at midnight and on sync (9.2). Until a seasonal scene has art, the Spotlight page shows No Theme (9.1).
- Theme Overlap, Theme Off and Bad Date flags.
- Layered scenes built from separate art pieces: background, extras, sign, surfaces with stand lines, books and empty spots, in the order in SPEC 9.5.
- The piece loader: student `.webp`, `.png`, `.jpg`, then Claude's `.svg`, then the code placeholder (`ASSETS.md`).
- Claude draws every piece for `no-theme` and the eight `room-*` scenes as SVG, using the `draw-scene-art` skill. Check each one at `?demo=1&scene=<id>&grid=1`.
- The empty spot tent card picks up each scene's palette.
- The Art by credits screen and button, reading `assets/credits.json` (SPEC 7.5).
- Gentle ambient motion on `extra-*` pieces with CSS, off under Reduced Motion.

**Done when**

- [x] A `?date=YYYY-MM-DD` query parameter lets Brad preview any day's theme.
- [x] A `?scene=<id>` parameter previews any scene directly.
- [x] Theme resolution tests cover events beating seasons, shortest event winning, ties going to the later start, and ranges that cross New Year.
- [x] `no-theme` and all eight genre rooms have finished Claude SVG art for every piece.
- [x] Dropping a single student piece (for example only a `sign.png`) replaces just Claude's version of that piece, and the rest of the scene is unchanged.
- [x] `?grid=1` shows the red stand lines, and every surface sits on them.
- [x] The Art by button appears only when `credits.json` has entries, and the screen groups artists by scene.

---

## Phase 7: Polish and handover

- Sounds with graceful handling of missing files (13).
- Reduced Motion and Text Size checked across every view.
- Kiosk hardening and performance (14). Leave the kiosk running in demo mode for at least an hour to check for memory growth.
- Remove `connection-test.html` and debug pages, or hide them behind `?debug=1`.
- Write `README.md` for Brad: how to run locally, how to deploy to GitHub Pages, how to add art and sounds, and where to change wording (`strings.js`).
- Final check of every section of SPEC.md, listing anything not implemented.

**Done when**

- [x] Every SPEC section is implemented or listed as a known gap.
- [x] The app is deployed to GitHub Pages and the Kiosk link works (confirmed by Brad 2026-12-09).

**Known gaps at handover (2026-12-09)**

- SPEC 9.1, 9.3, 9.4: the 13 seasonal scenes and their genre-room decorations aren't drawn (Phase 8). Seasonal dates show the standard shelves. `seasonalTouches` is read but has nothing to show until then.
- SPEC 9.4: the registry has no per-scene sign placement tweaks; every sign is fitted to the sign area. Not needed for Claude's art; add one if a student sign needs it.
- SPEC 9.5: the Banner Title fits the middle 80% of the sign area, not of the drawn sign. They match for Claude's signs; a student sign drawn much narrower could need the tweak above.
- SPEC 13: the two sound files aren't supplied yet (`assets/sounds/page-flip.mp3`, `whoosh.mp3`).
- Not yet checked on the real touchscreen: pinch and double-tap blocking, the 5-second corner hold, carousel swipes, 60 fps on the school PC, and a full school day of running.
- Deployment: Brad pushes with GitHub Desktop and turns on GitHub Pages (README, "Publishing").

---

## Phase 9: Six more genres

**Goal:** 14 genres with a room each, a paged bottom bar, and a Full Screen switch.

- [x] 9.1: the 14 genres, old-name aliases, Tab 1 to 15, demo books, master sheet dropdowns and Tab rows (2026-12-09).
- [x] 9.2: the paged bottom bar (7 per page, dots, Next and Previous Page), label fitting, and the Full Screen switch (2026-12-09).
- [x] 9.3 to 9.5: Romance, Historical Fiction, Humor, Manga, Dystopian and Supernatural rooms drawn and checked with `?grid=1` (2026-12-09).
- [x] 9.6: SPEC, ASSETS, README, manual, and the master sheet's How To text and notes (2026-12-09).
- [x] 9.7: a Lookup Sources card on the Settings tab (order, on or off, Google Books Key), Apple Books summaries, and the Find Ratings panel page (2026-12-09).
- [ ] Brad: create a free Google Books key limited to the kiosk's address, and paste it into the Settings tab.

**Done when**

- [x] A sheet with only the old 8 genres and Tab 1 to 9 still reads with no new flags.
- [x] Every genre fits on the bar at 1920 x 1080 and 1366 x 768, with no label cut off.
- [x] `tests.html` passes.
- [ ] Full Screen tried on the kiosk's own Chrome (Brad).

---

## Phase 10: Teacher Picks

**Goal:** teachers recommend books in the sheet, students find them on their own tab with a note.

- [x] Two optional Books columns: Teacher Pick (a name) and Why I Recommend It (a note). Older sheets without them keep working (2026-12-10).
- [x] A Teacher Picks tab on the bottom bar, after Spotlight by default, with an apple bookmark and the Spotlight scene. It only shows when a book is picked. Tab 1 to 16 in Settings.
- [x] A "Recommended by" card on the open book, on every tab, with the teacher's note.
- [x] A Check Teacher Note card for notes that are too long or have a web address or a word to check. Notes skip approval.
- [x] Demo picks, tests, the master sheet (columns, notes, Tab 16, How To), SPEC, README and the manual.

**Done when**

- [x] `tests.html` passes, and the demo's Teacher Picks tab and card look right at 1920 x 1080.
- [ ] Teachers add their first picks in the real sheet (Brad).

---

## Phase 11: Four more tabs

**Goal:** Novels in Verse, New to SGMS, Author Spotlight and Monthly Read, each with its own room, at the end of the tab order (Brad 2026-12-11).

- [x] Novels in Verse is a 15th genre, picked in the Genres column.
- [x] New to SGMS: the 18 lowest rows; the 6 newest are pinned, 3 spots rotate.
- [x] Author Spotlight: a Featured Author setting; the name shows on an easel; blank hides the tab.
- [x] Monthly Read: a Books column with a Yes dropdown.
- [x] Tab 1 to 20, four drawn rooms, demo data, tests, the master sheet (column J, dropdowns, Tab 17 to 20, the Author Spotlight card, How To), SPEC, ASSETS, README.
- [x] The manual.

**Done when**

- [x] `tests.html` passes, and the four rooms look right in the demo at 1920 x 1080.
- [ ] Brad types a Featured Author and marks Monthly Reads in the real sheet.

---

## Phase 8: Seasonal scenes (after launch)

**Goal:** the 13 seasonal Spotlight pages and the genre room touches.

- Claude draws every piece for the 13 `season-*` scenes and the three decorations for each of the 13 `touches/*` folders, using the `draw-scene-art` skill (SPEC 9.3, 9.4).
- Genre room touches at random columns per row (9.3).
- Update the manual's seasonal themes note once the scenes are live.

**Progress**

- [x] Christmas: scene, touches, and the touch placement code (2026-12-09).
- [x] Winter: scene and touches (2026-12-09).
- [ ] The other 11 themes, in calendar order.

**Done when**

- [ ] `?date=` shows each season's finished scene on the Spotlight page, and its touches in the genre rooms when Seasonal Touches is TRUE.
- [ ] Touches never cover a book cover.
- [ ] `?grid=1` alignment checks pass for every seasonal scene.
