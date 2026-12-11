# Book Spotlight: Product and Technical Spec

This is the source of truth for the kiosk. The librarian-facing manual (`Background Information/Book Spotlight Manual.docx`) describes the same behaviour in plain language. If this spec and the manual disagree, flag it in your phase summary rather than guessing.

---

## 1. Overview

**Who uses it**

- **Students** (grades 6 to 8) walk up to a landscape touchscreen in the library, browse books on themed shelves, tap one to read about it, and leave. Sessions are short. Many students will tap fast and repeatedly; nothing a student does should break, reset or exhaust the kiosk.
- **The librarian** manages everything in a Google Sheet from her own computer. On the kiosk she only uses the hidden **teacher panel**, to connect the sheet, approve summaries and check problems.

**The golden rule:** type in the sheet, approve in the kiosk. The kiosk **reads** the published sheet and **never writes** to it.

**Core loop**

1. The kiosk fetches the published sheet's Books and Settings tabs as CSV about every 5 minutes.
2. It looks up covers, summaries, ratings, page counts and publish years for each book (section 6) and caches them.
3. It shows nine books per shelf in a fixed 3 by 3 grid inside a themed scene.
4. Anything an adult must act on becomes a **flag card** in the teacher panel (section 10).

---

## 2. Terms used in this spec

| Term | Meaning |
| --- | --- |
| Spotlight page | The home screen. Shows books with the Spotlight + Shelf status. |
| Genre tab / genre room | One page per genre, reached from the bottom bar. Each has its own scene. |
| Status | Per-book: `Spotlight + Shelf`, `Shelf Only` or `Hidden`. |
| Visible book | A book that is allowed on shelves: valid row, not Hidden, summary approved or typed (section 4.3). |
| Slot | One of the nine fixed book positions in the grid. |
| Empty spot | A folded paper tent card, tinted to match the scene, drawn in a slot when a shelf has fewer than nine books. |
| Surprise pick | One random Shelf Only book shown on the Spotlight page with a Surprise Pick ribbon. |
| Shelf Refresh | Periodic swapping of some books on a shelf while the kiosk is idle. |
| Scene | Everything behind and around the books on a page: a genre room, the No Theme Spotlight page, or a seasonal Spotlight page. Built from separate art pieces (section 9.5). |
| Art piece | One separate image the kiosk layers into a scene: a background, sign, surface, empty spot, decoration or extra. |
| Flag / card | A problem detected by the kiosk, shown as a card in Things to Check. |
| Teacher panel | Hidden adult screen opened by holding the top right corner for 5 seconds. |

---

## 3. The Google Sheet contract

The librarian gets her own copy of the master sheet from the Template link. Tab names, headers and setting labels are fixed. Read everything **by name or label**, never by hard-coded row number, because the librarian may adjust formatting.

### 3.1 Tabs

| Tab | Purpose | Known gid in the master |
| --- | --- | --- |
| Books | One row per book | `100` |
| Settings | All sheet-controlled settings, laid out as cards | `2005200873` |
| How To | Human instructions only. **The kiosk ignores this tab.** | `802573009` |

Copies made with Google's "Make a copy" keep tab gids, so use these gids first. Verify this in Phase 0 and fall back to discovery if needed (section 5.2).

### 3.2 Books tab

Row 1 is the header row. Match columns by the header text **before the first opening bracket**, case-insensitive, trimmed:

| Header in sheet | Key | Required | Notes |
| --- | --- | --- | --- |
| `Title (required)` | `title` | Yes | |
| `Author (required)` | `author` | Yes | |
| `Genres (required, up to 3)` | `genres` | Yes | Multi-select dropdown. CSV gives a comma-separated string, e.g. `Adventure & Fantasy, Realistic Fiction`. |
| `Status (required)` | `status` | Yes | `Spotlight + Shelf`, `Shelf Only`, `Hidden` |
| `Cover Link (auto-fills if left blank)` | `coverLink` | No | Any image URL, or a Google Drive share link |
| `Summary (auto-fills if left blank)` | `summary` | No | Typed text counts as approved |
| `Star Rating (auto-fills if left blank)` | `rating` | No | Number from 1 to 5, decimals allowed |
| `Teacher Pick (optional)` | `teacherPick` | No | A teacher's name (Phase 10). Puts the book on the Teacher Picks tab |
| `Why I Recommend It (optional)` | `teacherNote` | No | The teacher's note, shown as typed with no approval. Ignored when Teacher Pick is blank |
| `Monthly Read (optional)` | `monthlyRead` | No | `Yes` dropdown (Phase 11). `Yes`, `Y`, `TRUE`, `X` or a tick puts the book on the Monthly Read tab |

Rows go down to row 1000. Track each book's **sheet row number** (header is row 1) and the **column letter** of each field, for flag cell references.

**The fourteen genres** (exact spelling, in default Tab Order): `Adventure & Fantasy`, `Sci-Fi`, `Mystery & Thrillers`, `Horror`, `Realistic Fiction`, `Graphic Novels`, `Romance`, `Sports`, `Historical Fiction`, `Humor`, `Manga`, `Dystopian`, `Supernatural`, `Non-Fiction`.

**Old names (Phase 9 rename):** `Scary Stories` reads as `Horror`, `Real Life` as `Realistic Fiction`, and `True Stories` as `Non-Fiction`, with no flag, so older sheets keep working. The renamed rooms keep their old art folders.

### 3.3 Settings tab

The Settings tab is a visual card layout. Some labels include a grey default hint, either after a middle dot (`Idle Reset (minutes) · default 2`) or on a second line (`Seasonal Touches in Genre Rooms\ndefault TRUE`).

**Finding a setting:** scan every cell. Normalise each cell's text by: taking the text before ` · ` or before the first newline; removing a trailing `(minutes)` or `(%)`; trimming; lowercasing. If it equals a known label below, the setting's value is in the **cell immediately to the right**. Record that value cell's A1 reference for flags.

| Label (as normalised) | Key | Type | Default | Limit |
| --- | --- | --- | --- | --- |
| banner title | `bannerTitle` | text | `Book Spotlight` | up to 20 characters |
| text size | `textSize` | enum | `Normal` | `Normal`, `Large`, `Extra Large` |
| reduced motion | `reducedMotion` | bool | `FALSE` | TRUE or FALSE |
| new ribbon days | `newRibbonDays` | int | `7` | 1 to 60 |
| passcode lock | `passcodeLock` | bool | `FALSE` | TRUE or FALSE |
| passcode | `passcode` | text | `1111` | exactly 4 digits |
| owl alert | `owlAlert` | bool | `TRUE` | TRUE or FALSE |
| idle reset | `idleResetMin` | int minutes | `2` | 1 to 30 |
| open book auto-close | `openBookCloseMin` | int minutes | `2` | 1 to 30 |
| shelf refresh every | `refreshEveryMin` | int minutes | `15` | 5 to 120 |
| books refreshed | `booksRefreshed` | int | `4` | 1 to 9 |
| refresh count | `refreshCount` | enum | `Exact` | `Exact`, `Random up to` |
| refresh style | `refreshStyle` | enum | `One by one` | `One by one`, `All at once` |
| pause length | `pauseLengthMin` | int minutes | `50` | 5 to 240 |
| spotlight theme | `spotlightTheme` | enum | `Auto Theme` | `Auto Theme`, `No Theme`, `Seasonal` |
| chosen theme | `chosenTheme` | enum | `Christmas` | one of the 13 theme names |
| seasonal touches in genre rooms | `seasonalTouches` | bool | `TRUE` | TRUE or FALSE |
| empty spot sayings | `sayingsMode` | enum | `Rotate` | `Rotate`, `Single` |
| saying 1 ... saying 5 | `sayings[0..4]` | text | blank | up to 25 characters each |
| empty spot animation cooldown | `emptySpotCooldownMin` | int minutes | `5` | 1 to 60 |
| surprise picks | `surprisePicks` | bool | `TRUE` | TRUE or FALSE |
| surprise pick changes every | `surpriseEveryMin` | int minutes | `60` | 10 to 240 (sheet label: `Surprise Pick Changes Every (minutes) · default 60`, in the Surprise Picks card) |
| surprise pick chance | `surpriseChance` | int percent | `100` | 0 to 100 |
| surprise pick animations | `surpriseAnimations` | bool | `TRUE` | TRUE or FALSE |
| source 1 ... source 5 | `sources` | list | `Open Library`, `Wikipedia`, `Apple Books`, `Google Books`, blank | Dropdowns; see 6.1 |
| google books key | `googleBooksKey` | text | blank | Optional. A browser key limited to the kiosk's address (6.1) |
| tab 1 ... tab 20 | `tabOrder[0..19]` | text | Tab 1 = `Spotlight`, Tab 2 = `Teacher Picks`, Tabs 3 to 17 = the genres in the order listed in 3.2, then `New to SGMS`, `Author Spotlight`, `Monthly Read` | Tab 1 is always Spotlight regardless of value. A sheet with fewer Tab rows still works: genres it leaves out follow in default order, Teacher Picks goes right after Spotlight, and the three Phase 11 tabs go at the end, when no row names them. |
| featured author | `authorSpotlight` | text | blank | Phase 11. Books by this author fill the Author Spotlight tab, and the name shows on the room's easel. Blank: the tab is empty, so it is hidden. Not labelled "Author Spotlight", which is a Tab row value. |

**Theme Calendar block:** find the cell whose text is `Theme` with `On`, `Start`, `End` in the three cells to its right. Each following row, until the Theme cell is blank, is one theme: name, On (`TRUE`/`FALSE`), Start and End written like `Aug 1` (month abbreviation, day, no year).

**Booleans** arrive as the strings `TRUE` or `FALSE`. Treat anything else as invalid and use the default.

**Missing settings:** if a label is not found, use the default silently. Do not flag missing labels; the librarian cannot add labels.

### 3.4 Theme list and types

Themes are fixed in code. The sheet only controls On, Start and End.

| Theme | Type |
| --- | --- |
| Back to School | Season |
| Fall | Season |
| Halloween | Event |
| Thanksgiving | Event |
| Christmas | Event |
| Winter | Season |
| Lunar New Year | Event |
| Valentine's Day | Event |
| Presidents' Day | Event |
| St. Patrick's Day | Event |
| Spring | Season |
| Earth Day | Event |
| Summer | Season |

---

## 4. Parsing and validation rules

### 4.1 Books

Apply in this order. Each rule that fires raises the flag named in brackets (section 10).

1. **Fully blank rows** (all seven fields empty) are ignored, with no flag.
2. **Missing Title or Author** [Missing Title or Author]: the book stays off all shelves.
3. **Genres:** split on commas, trim, then match each token to the fourteen genres (or an old name, 3.2) by a normalised comparison (lowercase, remove spaces, punctuation and `&`/`and`). Unmatched tokens: try a fuzzy match (edit distance up to 2 on the normalised form). If it matches, use it and raise [Spelling Error]. If not, drop the token and raise [Spelling Error]. Remove duplicate genres.
4. **More than 3 genres** [Too Many Genres]: keep the first 3.
5. **No valid genre** [Missing Genre]: a Shelf Only book stays off all shelves; a Spotlight + Shelf book may still appear on the Spotlight page.
6. **Status:** match case-insensitively. Blank or unrecognised [Blank Status]: treat as Shelf Only.
7. **Hidden:** excluded everywhere, no flag.
8. **Duplicates** [Duplicate]: same normalised title and normalised author. The first row wins; later rows are ignored.
9. **Rating:** if typed, parse as a number from 1 to 5; otherwise ignore the typed value and use the looked-up rating.

### 4.2 Settings

- **Numbers outside their limit** [Out of Range]: too high uses the maximum, too low uses the minimum. Non-numbers use the default and also raise [Out of Range].
- **Text too long** [Too Long]: Banner Title over 20 characters, or a saying over 25. Shorten to fit with an ellipsis.
- **Passcode:** if Passcode Lock is TRUE and the passcode is not exactly 4 digits [Missing Passcode], the panel opens without a passcode.
- **Tab Order:** Tab 1 is always Spotlight. For Tabs 2 to 16, if a genre or Teacher Picks repeats [Duplicate Tab], the repeat slot gets an unused genre (in the default order). Blank or invalid slots also get unused genres. Every genre and Teacher Picks appear exactly once; Teacher Picks goes right after Spotlight when no row names it.
- **Theme Calendar dates:** parse `Mon D` (accept full month names and missing spaces as a kindness). Unreadable [Bad Date]: that theme is skipped.

### 4.3 When a book is visible on shelves

A book is **visible** when all are true: valid row (4.1), status is not Hidden, it has at least one genre (or is Spotlight + Shelf for the Spotlight page only), and its summary is **typed in the sheet** or an **auto summary has been approved** on this kiosk. A book with no summary found at all is treated as needing a typed summary: it is not visible and raises [Summary Needs Approval] with the middle text "No summary was found. Type one in the Summary column."

---

## 5. Connecting to the sheet

### 5.1 The link

In Setup, the librarian pastes the **Publish to web** link, which looks like `https://docs.google.com/spreadsheets/d/e/2PACX-.../pubhtml`. Accept any URL containing `/spreadsheets/d/e/<KEY>/`. Extract `<KEY>`.

If she pastes a normal edit link (`/spreadsheets/d/<ID>/edit`), show: "That's the sheet's edit link. Please use the link from File, Share, Publish to web."

Store the key in localStorage. Connecting happens **once per kiosk** unless the browser is reset.

### 5.2 Fetching CSV

- CSV URL per tab: `https://docs.google.com/spreadsheets/d/e/<KEY>/pub?gid=<GID>&single=true&output=csv`, plus a cache-busting query parameter.
- Try the known gids (3.1). If the Books or Settings fetch fails or the header row does not match, try discovering gids by fetching `.../pubhtml` and reading tab names and gids from it. If that also fails, show a connection error in Setup with plain advice ("Check that the sheet is published, and that you copied the Publish to web link").
- **Phase 0 must confirm** that these CSV URLs can be fetched from a GitHub Pages origin (CORS) and report back.
- Poll every **5 minutes**. Google takes up to about 5 minutes to republish changes; say so in the panel.
- **Refresh Now** (panel switch) refetches immediately.
- If a fetch fails after a successful connection, keep showing the last data in memory and update "Last synced" in Setup. Do not show errors to students. Do not store sheet data offline between browser sessions.

### 5.3 No sheet connected

- **Students see** a friendly full-screen message inside a pleasant placeholder scene: "Book Spotlight is getting ready. Check back soon!" with small text: "Adults: hold the top right corner for 5 seconds to connect the sheet."
- **The teacher panel** shows a red banner, "No sheet connected", with a button that opens Setup.
- `?demo=1` loads the CSVs in `/demo` instead, for development and testing.

---

## 6. Book lookup

### 6.1 Sources

Look up each visible-candidate book once, cache the result, and only re-look-up when its title or author changes, or when the Lookup Sources card changes.

**Lookup Sources card (Phase 9.7).** The Settings tab lists the sources in order: `Source 1` to `Source 5` (dropdowns of `Open Library`, `Wikipedia`, `Apple Books`, `Google Books`; defaults in that order, Source 5 blank) and `Google Books Key · optional`. Sources are tried top to bottom, and each fills only what the ones above it left empty (cover, summary, rating, pages, year). Blanks, repeats and unknown names are skipped with no flag. All five blank means nothing is looked up. A sheet without the card uses the default order. Found summaries still wait for approval (6.4); a typed rating or summary always wins (6.2). Found descriptions lose their sales paragraphs first (bestseller lines, quoted blurbs, "this edition features", "For fans of", and a leading "From the award-winning author X comes"), and stop where the story ends: at "Perfect for readers who love", award lists, "more titles in the series" or a note about the publisher, everything after is cut. Sentences about the author's awards are dropped. Titles are matched with their subtitle after a colon or a spaced dash ("THE NEVERFEAR - IMPOSSIBLE CREATURES BOOK 3" finds "The Neverfear"), an exact whole title always wins over another book of the same series, ": A Novel" counts as no subtitle, and a series name ("RIVAL HIGH") finds book 1 of that series by the same author on Apple Books. At least one paragraph is always kept. A book still missing stars or a summary is asked again every 7 days, keeping whatever was already found, so an approved summary never changes. A new source can only be added in code, with an adapter in `lookup.js`, and only if it answers a browser directly with no secret key. Common Sense Media, Goodreads and similar sites can't be sources: they have no open data feed, the browser blocks reading their pages, and their terms forbid copying. Teacher panel → **Find Ratings** lists shown books with no stars and tells an adult what to search on Common Sense Media from their own computer (11.3). Run at most 3 lookups at a time, and spread them out so a first sync of many books does not hammer the APIs.

**Primary: Open Library** (no key).

- Search: `https://openlibrary.org/search.json?title=<title>&author=<author>&limit=5&fields=key,title,author_name,cover_i,first_publish_year,number_of_pages_median,ratings_average,ratings_count`
- Pick the best result: prefer an exact normalised title match, then an author match, then one with `cover_i`.
- Cover: `https://covers.openlibrary.org/b/id/<cover_i>-L.jpg`
- Summary: fetch `https://openlibrary.org<key>.json` and read `description` (a string, or an object with `value`).
- Rating: `ratings_average` rounded to one decimal, shown only if `ratings_count` is at least 3.
- Search with the **first author only**, without nicknames in quotes or brackets (a cell like `Maia Kobabe & Swati "Lucky" Srikumar` finds nothing; `Maia Kobabe` finds the book).
- Page count: `number_of_pages_median`. Year: `first_publish_year`.

**Backup cover sources** (used in order only if Open Library has no cover, or its cover image turns out to be a placeholder: under 100 px wide, or not taller than it is wide. Open Library's cover server has been seen returning a 79 x 79 grey square with a success status):

1. **Wikipedia** (no key): `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=<title> <author> novel&gsrlimit=1&prop=pageimages&piprop=original`. Use the image only if the page title closely matches the book title.
2. **Apple iTunes Search** (no key, "Apple Books" on the card): `https://itunes.apple.com/search?term=<title> <author>&media=ebook&limit=5`. Use `artworkUrl100` with `100x100` replaced by `600x600`, only if `trackName` closely matches the title. Also gives a rating (`averageUserRating`, rounded to one decimal, if `userRatingCount` is at least 3) and, since Phase 9.7, a summary from `description`.

**Optional: Google Books**: `https://www.googleapis.com/books/v1/volumes?q=intitle:<title>+inauthor:<author>`, plus `&key=<key>` when the Settings tab has a Google Books Key. Without a key it often answers "too many requests". It is known to be blocked at Brad's school. Try it once per session; if it fails, disable it silently for the session (a new key turns it back on). When reachable, it may supply a summary, rating or cover that Open Library lacked.

Phase 0 must test every source from GitHub Pages and report which ones work.

### 6.2 What the sheet overrides

- **Cover Link typed:** always use it. If it is a Google Drive link (`drive.google.com/file/d/<ID>/...` or `open?id=<ID>`), convert it to `https://drive.google.com/thumbnail?id=<ID>&sz=w800`. If the image fails to load, raise [No Cover Found] with middle text "The cover link didn't load. Check it's shared as Anyone with the link."
- **Summary typed:** use it, and it counts as approved.
- **Star Rating typed:** use it.

### 6.3 Stand-in cover

If no cover is found [No Cover Found], draw a clean stand-in: a cloth-textured book cover in a colour derived from a hash of the title, with the title and author in a readable serif. It must look intentional, not broken.

### 6.4 Summary approval

- Every **auto-found** summary must be approved by an adult before the book is visible. There is **no approve-all button**.
- Approval is stored on this kiosk, keyed by normalised title, normalised author and a hash of the summary text. If the summary text changes, it needs approval again.
- **Reject** (the X) keeps the book off shelves and raises [Summary Rejected] until a summary is typed in the sheet.
- Clean summaries before showing them: strip HTML and markdown links, collapse whitespace, remove "([source])" style trailers.
- In the review card, show a gentle "Read this one carefully" note if the summary is very long (over 900 characters), contains a URL, or contains a word from a small built-in list of words inappropriate for middle school. This is a hint only; the adult still decides.

### 6.5 Check connections

Setup has a **Check connections** button that tests the sheet, Open Library search, Open Library covers, Wikipedia, iTunes and Google Books, and shows each as "Working" or "Blocked or offline".

---

## 7. Screen layout

### 7.1 The stage

- All kiosk visuals live in a fixed **1920 x 1080 stage**, scaled with a CSS transform to fit the window while keeping 16:9. Letterbox with a dark neutral colour if the screen is a different shape.
- All coordinates in this spec and in `ASSETS.md` are stage pixels.
- `?grid=1` overlays the slot rectangles, sign area and bottom bar outline on top of the scene, so Brad can line up his art.

### 7.2 Regions

| Region | Stage rectangle (x, y, w, h) | Notes |
| --- | --- | --- |
| Sign area | 560, 30, 800, 110 | Where each scene draws the Banner Title text |
| Book grid | 3 rows x 3 columns, centred | Fixed for every page and scene |
| Surfaces | 3 rows, 1000 px wide, centred on x = 960 | What each row of books stands on. Top edges sit at the book bottoms (below) |
| Bottom bar | 0, 930, 1920, 150 | Bookmarks, reachable by shorter students |

**Book slots** (fixed in `config.js`, centred in each cell):

- Book size: 160 x 240 (2:3). The cover is fitted with `object-fit: cover`.
- Columns centred at x = 640, 960, 1280.
- Rows: book bottoms sit at y = 380, 645, 910 (books stand on surfaces), so book tops are at y = 140, 405, 670 and each row has a 25 px gap above it for the surface below the row before. Record final numbers in `config.js` and `ASSETS.md`, and never change them per scene. (The first draft used 210 x 300 books at y = 440, 680, 910, but those rows overlapped by 60 px; see `DECISIONS.md`.)

### 7.3 Bottom bar (bookmarks)

- Items, left to right: **Spotlight**, then each genre (and **Teacher Picks**, Phase 10) in Tab Order **that has at least one visible book**, then a gold **Surprise Me** button at the end. Teacher Picks has an apple motif.
- A small, quiet **Art by** button (a palette icon) sits at the far right of the bar, after Surprise Me. It is only shown when `assets/credits.json` has at least one entry (7.5).
- Bookmarks are dim but readable. On mouse hover, or the moment a finger presses down, a soft spotlight starts; the selected bookmark is brighter, slightly larger, and takes on its genre's style (colour and a small motif).
- Touch targets at least 90 px tall.
- **Pages (Phase 9):** with 8 genres or fewer showing, they all fit on one bar. With more, pages fill in Tab Order, 7 genres each, and only the last page can be short (9 genres make 7 + 2). Genres with no books are left out, so the ones after them move up. Bookmarks are the same width on every page, and a short last page is centred. A **Next Page** button sits just before Surprise Me, with a dot for each page under its label. On the last page it becomes **Previous Page** (two pages) or **First Page** (three or more), with a back arrow. The bar turns to the page holding the current shelf when the pages change, and Idle Reset returns it to page 1.
- Labels that do not fit on 2 lines shrink, to no less than 14 px.

### 7.4 Open book view

- Tapping a book: it slides out of its slot and opens in a large centred panel (about 1300 x 780). The scene and bottom bar dim; only the open book is lit.
- Contents: cover, title, author, star rating (if any), summary, page count and publish year (only if available), and a strip "If you like this, try..." with 2 or 3 tappable recommendations (8.9).
- **Teacher Picks (Phase 10):** a picked book shows a note card above the summary on every tab: "Recommended by Ms. Patel" and, if typed, the teacher's note (at most 3 lines). The card never shrinks; the summary makes room.
- A large X button (at least 90 px) and tapping outside the book both close it. It slides back into its slot.
- Text Size scales only this view's text: Normal 1.0, Large 1.2, Extra Large 1.4.
- Nothing scrolls. The whole summary fits the page: if it is long, the recommendation strip makes way first, then the summary text shrinks (to no less than 75% of its Text Size); a summary still too long ends with "...".
- Sounds: page-flip on open, whoosh on close (if sound is on).

### 7.5 Art by (credits screen)

Claude draws a finished SVG version of every art piece. Students in the school's art classes can replace any piece with their own, and each student artist is credited on the kiosk. Claude's art is not credited.

- **Data:** `assets/credits.json`, kept in the repository and edited by Claude Code when art is added (the `add-scene-art` skill). Never read credits from the Google Sheet. Format:

```json
[
  { "name": "Maya R.", "piece": "Background", "scene": "room-sci-fi", "file": "background.png" },
  { "name": "Jordan T.", "piece": "Snow globe decoration", "scene": "touches-christmas", "file": "top.png" }
]
```

`file` is the student's art file in that scene's folder. The kiosk uses it to know which student pieces exist (9.5).

- **Names are first name and last initial only.** The kiosk is a public website. If an entry looks like a full name, Claude Code must ask Brad before adding it.
- **Screen:** opened from the Art by button. A full-screen panel in the No Theme style, titled "Art by", grouped by scene in a friendly order (Spotlight page, genre rooms in Tab Order, seasonal decorations, seasonal scenes), each line reading "Maya R., Background". Pieces with several artists list each name.
- If the list is longer than the screen, it scrolls by touch and slowly auto-scrolls when untouched (no auto-scroll under Reduced Motion).
- A large X closes it. Idle Reset also closes it.
- If `credits.json` is missing, empty or invalid, hide the Art by button and log a console warning only.

---

## 8. Shelf logic

### 8.1 Pools

- **S**: visible books with status Spotlight + Shelf.
- **O**: visible books with status Shelf Only.
- **G(genre)**: visible books (S or O) that have that genre.
- **G(Teacher Picks)** (Phase 10): visible books (S or O) with a name in Teacher Pick. A picked book with no genre still counts, even if it is Shelf Only. The Teacher Picks tab fills like a genre tab (8.3).
- **G(New to SGMS)** (Phase 11): the 18 visible books lowest in the Books tab, newest (lowest row) first. The 6 newest are pinned: they are always on the shelf and Shelf Refresh never swaps them; the other 3 slots rotate through books 7 to 18.
- **G(Author Spotlight)** (Phase 11): visible books whose Author cell names the Featured Author. Names are compared whole, ignoring case, accents and spacing; a single typed word matches a surname; a cell with several authors (split on `&`, `,`, `;`, `and`) matches any of them.
- **G(Monthly Read)** (Phase 11): visible books marked in Monthly Read.

Each shelf (the Spotlight page and each genre tab) keeps its own current assignment of up to 9 slots while the app runs.

### 8.2 Spotlight page composition

1. If a surprise pick is active (8.4), it takes one random slot.
2. Fill remaining slots from S, using fairness weighting (8.6).
3. Any slots still empty become empty spots (8.10).

Shelf Only books never fill the Spotlight page except as the surprise pick or through Shelf Refresh (8.5).

### 8.3 Genre tab composition

Fill up to 9 slots from G(genre) with fairness weighting. Empty slots become empty spots. A tab with no visible books is not shown in the bottom bar at all.

### 8.4 Surprise picks

- Enabled when `surprisePicks` is TRUE and O is not empty.
- Time is split into **periods** of `surpriseEveryMin`, aligned to local midnight (so a 50-minute setting lines up with class periods each day).
- At the start of each period, roll once against `surpriseChance`. On success, pick one book from O (fairness weighted, not the previous period's pick) and a random slot. Store the period id, book and slot.
- The pick stays for the whole period. **Shelf Refresh never swaps it.**
- It wears a **Surprise Pick** ribbon (distinct colour from the New ribbon). If a book qualifies for both, show only the Surprise Pick ribbon.
- **Arrival:** when a new pick appears on a visible Spotlight page, play one of the two arrival animations, chosen at random: **spotlight drop** (a soft spotlight beam fades in over the slot and the book drops into it) or **slide and bounce** (the book slides in from the side and settles with a small bounce). If `surpriseAnimations` is FALSE or `reducedMotion` is TRUE, simply fade in. Built with CSS and the Web Animations API, no library.

### 8.5 Shelf Refresh

- **Runs on a shelf only when that shelf has at least one eligible book not currently showing:**
  - Spotlight page: when S has 9 or more books and there are other S or O books not on screen. This runs even when O is empty (more than 9 S books is enough).  - Genre tab: when G(genre) has more than 9 books.
- **Timing:** every `refreshEveryMin`. Never while a book is open or the teacher panel is open, and never while Pause Rotation is active. If a refresh is due while a book is open, wait until it is closed, then wait **15 more seconds**. If another book is opened during those 15 seconds, the wait starts over.
- **How many:** `booksRefreshed`. If `refreshCount` is `Random up to`, pick a random number from 1 to that value.
- **Which slots leave:** random, excluding the surprise pick and the **most recently closed book**.
- **Who comes in (Spotlight page):** for each swap, 85% chance a book from S not on screen, 15% chance a book from O not on screen (never the surprise pick). If the chosen pool is empty, use the other; if both are empty, stop.
- **Who comes in (genre tab):** from G(genre) not on screen.
- **Style:** `One by one` (a few seconds apart) or `All at once`, using the same two arrival animations (or a fade under Reduced Motion).
- Shelves not currently on screen refresh silently, without animation.

### 8.6 Fairness

Track `lastShownAt` per book. When choosing, weight each candidate by `1 + min(hours since last shown, 24)`. Books never shown get the maximum weight. This keeps it random but makes sure nothing gets buried.

### 8.7 Pause Rotation

A teacher panel switch. Freezes Shelf Refresh and surprise pick changes on all shelves for `pauseLengthMin`, then resumes on its own. Tapping it again un-pauses early. Store the pause end time so a page reload keeps the pause.

### 8.8 Timers and idle behaviour

- **Idle Reset:** after `idleResetMin` with no input, close any open book, close the teacher panel (re-locking it), and return to the Spotlight page. No visible timer.
- **Open Book Auto-Close:** after `openBookCloseMin` with no input while a book is open, close it.
- **Idle wiggle:** after 30 seconds without input, every 20 to 40 seconds one random book on the current shelf gives a gentle wiggle. Disabled by Reduced Motion.
- **Surprise Me** (bottom bar): a spotlight sweeps across the current shelf, lands on a random visible book, and opens it. Under Reduced Motion, skip the sweep and open the book.

### 8.9 Recommendations ("If you like this, try...")

- Candidates: visible books that share **any** genre with the open book, excluding the open book and **excluding books currently on screen**.
- Choose up to 3 with fairness weighting. If fewer than 2 are found, top up from on-screen books that share a genre. If still none, hide the strip.
- Tapping a recommendation swaps the open book to that one.

### 8.10 Empty spots

- Drawn in empty slots. **Every scene uses the same empty spot:** a folded paper tent card, recoloured from the current scene's palette (section 9.4). It must look clearly different from a real book.
- **Tap animation (all scenes):** the card folds into a paper airplane, flies off, and a fresh card unfolds back into the slot.
- **Sayings:** if any of Saying 1 to 5 are filled in, all rooms use them (Rotate cycles through the filled ones across the empty slots; Single uses the first filled one). If none are filled in: default sayings `Coming Soon` and `More to Come`, except the Sports room, which uses `Next Season`.
- **Tap:** plays the paper airplane animation, at most once per `emptySpotCooldownMin` (global across the kiosk). During the cooldown, a tap gives a small wiggle instead. Reduced Motion: wiggle only.

### 8.11 The New ribbon

- The kiosk records when it first sees each book (by normalised title and author), in localStorage.
- A book shows a **New** ribbon for `newRibbonDays` after it was first seen.
- **Fresh kiosk:** if there is no first-seen record at all (new kiosk or wiped browser), mark every book in the current sheet as already old. Only books added afterwards get the ribbon.
- **Clear New Ribbons** (panel switch) marks every current book as old.

---

## 9. Themes and scenes

### 9.1 Which scene each page uses

- **Spotlight page:** the active theme's seasonal scene, or the No Theme scene (polished wooden shelves).
- **Teacher Picks (Phase 10):** the same scene as the Spotlight page.
- **Phase 11 tabs:** each has its own room: Novels in Verse (a café with a writer's nook), New to SGMS (a Wildcats welcome hall in purple and black with the school logo), Author Spotlight (a book signing, with the Featured Author's name on an easel under "Meet the Author"), Monthly Read (a fixed display room with a calendar).
- **Genre tabs:** always their own room. When a theme is active and `seasonalTouches` is TRUE, add that theme's genre room touches (9.3).
- **Until Phase 8:** seasonal scenes and touches are not drawn yet. While a seasonal scene's folder has no art at all, the Spotlight page uses the No Theme scene and genre rooms get no touches. Theme resolution, its flags and `?date=` still work fully, so adding a season's art later needs no code changes.

### 9.2 Resolving the active theme

- `Spotlight Theme = No Theme`: no theme anywhere. Genre rooms get no touches, regardless of `seasonalTouches`.
- `Spotlight Theme = Seasonal`: use `chosenTheme`. If that theme's On box is FALSE [Theme Off], use No Theme.
- `Spotlight Theme = Auto Theme`: on today's date,
  1. consider only themes with On = TRUE and readable dates;
  2. a theme is active if today is within Start to End inclusive (handle ranges that cross New Year);
  3. an active **event** always beats an active **season**;
  4. if two events are active, the shorter range wins; if equal length, the one with the later start wins;
  5. if nothing is active, use No Theme.
- [Theme Overlap] is raised for any pair of **events** that are both On and whose date ranges overlap on any day of the year (checked whenever settings load, not just today).
- Re-resolve at midnight and on every sheet refresh. Changing theme re-renders the scene with a gentle crossfade.

### 9.3 Genre room touches (Phase 8)

Each theme has three small decorations, one per row, each a separate art piece (9.5). Each is placed at a **random column** of its row, standing on that row's surface in the gap beside a book, never covering a cover. Choose the random columns when the theme or page changes, and keep them stable for the session. Scale decorations to fit a 110 x 110 box, keeping their shape.

### 9.4 Scenes registry

Build a registry in `themes.js`: one entry per scene with `id`, `kind` (`room`, `noTheme`, `season`), its art folder, its palette (placeholder colours, the empty spot tint and the sign text colour), sign placement tweaks, per-surface stand lines (9.5), the list of optional extras with how each moves, and (for seasons) the three genre room touches. Every scene uses the **same** slot positions.

Scene ids (also the art folder names): `no-theme`; `room-adventure-fantasy`, `room-sci-fi`, `room-mystery-thrillers`, `room-scary-stories` (Horror), `room-real-life` (Realistic Fiction), `room-graphic-novels`, `room-true-stories` (Non-Fiction), `room-sports`, `room-romance`, `room-historical-fiction`, `room-humor`, `room-manga`, `room-dystopian`, `room-supernatural`; `season-back-to-school`, `season-fall`, `season-thanksgiving`, `season-halloween`, `season-christmas`, `season-winter`, `season-lunar-new-year`, `season-valentines-day`, `season-presidents-day`, `season-st-patricks-day`, `season-spring`, `season-earth-day`, `season-summer`.

Scene content (from the manual's appendix). These describe each art piece. Claude draws each one as SVG with the `draw-scene-art` skill; students who replace a piece may interpret it freely. If a piece has neither student art nor Claude's SVG, render a placeholder for that piece only (see `ASSETS.md`). The empty spot is the shared tent card in every scene (8.10).

**Genre rooms and No Theme**

| Scene | Top row | Middle row | Bottom row | Background |
| --- | --- | --- | --- | --- |
| No Theme (Spotlight) | Polished wooden shelf | Polished wooden shelf | Polished wooden shelf | Clean and elegant |
| Adventure & Fantasy | Castle wall with a banner and torch-lit stone ledge | Wooden table with a map, candle and treasure chest | Stone steps | Lanterns, sparkles, a dragon's tail past a window |
| Sci-Fi | Spaceship window and neon-edged metal ledge | Control console with blinking buttons | Storage pods with glass fronts | Drifting stars, a little robot rolling by |
| Mystery & Thrillers | Corkboard of clues and a ledge | Detective's desk with a lamp and typewriter | Filing cabinet with an open drawer | Dim light, rain, a sweeping spotlight |
| Horror (was Scary Stories) | Peeling wallpaper and an old mantel with candles | Dusty table with a candelabra | Old trunk with the lid open | Flickering candles, cobwebs, a peeking ghost |
| Realistic Fiction (was Real Life) | Bedroom wall with posters and a floating shelf | Desk with a lamp and headphones | Cubby organiser | Bright daylight, a moving curtain |
| Graphic Novels | Wall of comic panels and a ledge | Drawing desk with inks and pens | Comic shop spinner rack | Pop colours, ZAP! and BOOM! effects |
| Non-Fiction (was True Stories) | Marble gallery wall with display boxes | Display case with a fossil and compass | Pedestals with brass plaques | Gallery light, portraits, a velvet rope |
| Sports | Open lockers with gold trophy stands | Open lockers with gold trophy stands | Open lockers with gold trophy stands, bench below | Locker room wall |
| Romance | Window-box ledge under a striped awning | Café table with a gingham cloth and teacups | Cushioned bench | Flower-shop café: heart wreath, flower cart, twinkling string lights, a swaying heart garland |
| Historical Fiction | Carved mantel | Leather-topped writing desk with a quill | Brass-banded trunk | Old study: grandfather clock with a swinging pendulum, glowing oil lamps, a treasure map, a globe |
| Humor | Shelf with scalloped trim and dangling yo-yos | Polka-dot counter with a rubber chicken | Gag crate | Joke shop: bunting, a fun-house mirror, a popping jack-in-the-box, bobbing balloons, a gag table |
| Manga | Wooden shelf with paper cranes | Café counter with a wave-pattern curtain | Tatami-edged platform | Manga café: shoji screen, a swaying paper lantern, a comic-panel poster, drifting cherry petals, a bookcase. Original shapes only, no characters. |
| Dystopian | Riveted steel girder | Concrete ledge with moss | Supply crates | Overgrown bunker, hopeful not grim: a boarded window on a dusty skyline, a vault door, a flickering lamp, swaying vines |
| Supernatural | Shelf inlaid with crescent moons | Fortune table with a fringed cloth | Chest with glowing shapes | Calm moonlit parlour (never the orange Horror room): a huge moon, friendly spirit lights, floating candles, a crystal ball, a sleeping cat |

**Seasonal Spotlight scenes (Phase 8)**

| Theme | Top row | Middle row | Bottom row | Background | Genre room touches (top, middle, bottom) |
| --- | --- | --- | --- | --- | --- |
| Back to School | Chalkboard, books on the chalk tray | Top of the teacher's desk | Small shelf on the front of the desk | Classroom close-up | Red apple, ruler, Welcome Back! sticky note |
| Fall | Wooden fence, books on the top rail | Hay bale with small pumpkins | Wooden harvest crate | Orange sky, drifting leaves | Maple leaf, acorn, scarecrow on a post |
| Thanksgiving | Barn wall with corn garland and a ledge | Harvest table with candles | Wicker basket shelf among gourds | Cosy candlelight | Ear of corn, gourd, tiny turkey |
| Halloween | Spooky stone wall with cobwebs and a ledge | Old table with candles and a cauldron | Row of carved pumpkins | Full moon, bats | Bat, pumpkin, candy corn |
| Christmas | Mantel with garland and twinkle lights | Table with a gingerbread house | Presents under the tree | Falling snow, a glowing tree | Snow globe, candy cane, ornament |
| Winter | Frosty window, books on the sill | Fireplace mantel | Hearth with snow boots as bookends | Snowfall, frosty corners | Knitted hat, mittens, snowflake ornament |
| Lunar New Year | Red wall, lanterns, lacquered ledge | Low table with oranges | Carved cabinet front | Red and gold light | Red lantern, orange, paper fan |
| Valentine's Day | Pink wall, paper hearts, white ledge | Table of valentine cards | Card-swap mailbox shelf | Floating hearts | Teddy bear holding a heart, candy heart, envelope with a heart seal |
| Presidents' Day | Wall with bunting and a ledge | Desk with a flag, quill and scroll | Bookcase with gold star trim | Stars in a navy sky | Flag, bald eagle, Liberty Bell |
| St. Patrick's Day | Green wall with clover vines and a ledge | Tree stump table with clover | Rustic wooden cart | Rainbow, gold coins | Four-leaf clover, gold coin, green hat |
| Spring | Garden shed wall, flower boxes, window ledge | Potting bench | Garden crate among flower pots | Soft rain, butterflies | Tulip, watering can, butterfly |
| Earth Day | Vine-covered wall, reclaimed-wood ledge | Crate table with a plant | Planter box shelf | Sunny sky, a spinning Earth | Solar panel, recycling symbol, globe |
| Summer | Beach shack counter | Poolside lounge chair | Floating shelf at the pool edge | Sparkling water, a beach ball | Sunscreen, beach ball, sun wearing sunglasses |

Ambient background motion (drifting leaves, snow, sparkles, the robot, the ghost) is subtle, slow and off under Reduced Motion.

### 9.5 Layering art pieces

Scenes are **not** single painted images. Each scene is assembled from separate art pieces, and the kiosk places them. Every piece has a Claude-drawn SVG; a student piece (hand-drawn and scanned, or digital) with the same name replaces it. File names and sizes are in `ASSETS.md`.

**Layer order, back to front:**

1. **Background:** fills the stage (1920 x 1080), `object-fit: cover`.
2. **Extras (optional):** small pieces that move gently (a robot rolling by, a ghost peeking, falling leaves). Each extra's position and motion live in the scene registry. Placed behind the surfaces unless the registry says otherwise.
3. **Sign:** fitted inside the sign area (7.2), keeping its shape, centred. The Banner Title is drawn on top, centred within the middle 80% of the sign's width and height, auto-sized to fit, in a colour chosen per scene for contrast.
4. **Surfaces:** one image per row. Each is scaled to **1000 px wide**, keeping its shape, centred on x = 960, and positioned so its **stand line** sits exactly at that row's book bottom (y = 380, 645, 910). The stand line defaults to the image's top edge; the registry can set it as a percentage down the image (for example 18% for a desk whose top is drawn in perspective). If a scene supplies one `surface` image instead of three, use it for all three rows. A surface may extend down behind the row below, but never over a book.
5. **Decorations:** the seasonal genre room touches (9.3).
6. **Books and empty spots:** in their fixed slots. The tent card is fitted inside the 160 x 240 slot, keeping its shape, standing on the surface, tinted from the scene's palette, with the saying drawn on it.
7. **Ribbons**, then the **bottom bar**.

**Missing pieces:** each piece falls back independently, so a scene can mix student art, Claude's SVG and placeholders. A missing image must never show a broken-image icon.

**Loading:** for each piece, use a student `.webp`, then `.png`, then `.jpg`; then Claude's `.svg`; then the code placeholder. The kiosk learns which student files exist from the `file` field of their `credits.json` entries (7.5), so it never asks the server for files that aren't there (each miss would show as an error in the console). Scenes whose Claude art is finished are marked `drawn` in the registry. Never delete a Claude `.svg` when student art is added. Preload the current scene's pieces and the Spotlight page's pieces; load others when first needed.

**Alignment tools:** `?grid=1` draws the slots, the sign area and a red line at each row's book bottom, so stand lines can be checked against student art. `?scene=<id>` previews any scene.

---

## 10. Flags

Each flag becomes one card in Things to Check. Cards have three parts: **top** (the problem), **middle** (how to fix it), **bottom** ("Fix this in cell E3 (Books tab)"). Cards cannot be dismissed. They disappear when the next sync no longer detects the problem. Fixes always happen in the sheet.

Each card has a stable id (flag type plus location) so the kiosk can remember which cards have been **seen**.

| Flag | Trigger | Kiosk behaviour | Card middle text |
| --- | --- | --- | --- |
| Missing Title or Author | Title or Author blank on a non-blank row | Book off all shelves | Fill in both Title and Author. |
| Missing Genre | No valid genre | Shelf Only: off shelves. Spotlight + Shelf: Spotlight page only | Pick at least one genre. |
| Blank Status | Status blank or unrecognised | Treated as Shelf Only | Pick a Status from the dropdown. |
| No Cover Found | No cover from any source, or Cover Link failed to load | Stand-in cover | Paste an image link in Cover Link, shared as Anyone with the link. |
| Summary Needs Approval | Auto summary not yet approved, or no summary found | Book off shelves | Approve it in Summaries to Review, or type your own summary in the sheet. |
| Summary Rejected | Adult tapped X on the summary | Book off shelves until a summary is typed | Type a new summary in the Summary column. |
| Check Teacher Note | A teacher note over 220 characters, or with a web address or a word from the careful list (Phase 10) | Shown as typed (long notes are cut at 3 lines) | Shorten it, or change it if a student should not see it. |
| Duplicate | Same title and author on two rows | First row shown | Set one of them to Hidden. |
| Too Many Genres | More than 3 genres | First 3 used | Remove the extras. |
| Spelling Error | Genre token did not exactly match | Fuzzy match used, or token dropped | Pick it from the dropdown. |
| Duplicate Tab | Genre repeated in Tab Order | Unused genre fills the slot | Pick a different genre in this row. |
| Theme Overlap | Two On events overlap | Shorter event shows | Fix the dates so they don't overlap. |
| Theme Off | Seasonal mode and the Chosen Theme is off | No Theme shows | Tick its On box, or pick another theme. |
| Bad Date | Calendar date can't be read | Theme skipped | Write it like Aug 1. |
| Too Long | Banner Title over 20 or saying over 25 characters | Shortened to fit | Shorten it. |
| Out of Range | Number outside its limit or not a number | Max if too high, min if too low, default if not a number | Click the cell to see its limit, then fix it. |
| Missing Passcode | Lock TRUE but passcode not 4 digits | Panel opens without a passcode | Enter a 4-digit passcode. |

**Bottom text format:** `Fix this in cell <A1> (<Tab> tab)`. For multi-cell problems: `Fix this in rows 21 and 24 (Settings tab)`.

**Summary Needs Approval** is **not** listed as one card per book (that would flood setup day). Show a single summary card in Things to Check, "<N> summaries need approval", with a button that opens Summaries to Review. Each book's own approval lives in Summaries to Review.

---

## 11. Teacher panel

### 11.1 Opening it

- Press and hold the **top right corner** (a 140 x 140 stage-pixel invisible area) for **5 seconds**. No visible progress for students.
- If `passcodeLock` is TRUE and the passcode is valid: show a 4-digit keypad. Wrong code: shake. After 5 wrong attempts, ignore attempts for 60 seconds.
- The panel closes on its Close button, or on Idle Reset (and re-locks).

### 11.2 The owl

- When `owlAlert` is TRUE and there is anything **unseen** (an unseen flag card or an unapproved summary the adult hasn't viewed), a tiny owl in the top right corner blinks or softly glows.
- When FALSE, no owl. The panel's badges still work.
- Students should read it as decoration.

### 11.3 Main screen

- Red **No sheet connected** banner when not connected, with a button to Setup.
- Three large buttons, each with a **live count** and a small red **!** badge when something is unseen:
  - **Setup**
  - **Things to Check (3)**
  - **Summaries to Review (12)**
- **Instant switches** (saved on this kiosk only, never reset by sheet syncs):
  - **Sound** on or off, plus volume. Starts off.
  - **Refresh Now**: sync immediately.
  - **Pause Rotation**: see 8.7. Shows the remaining time while active.
  - **Clear New Ribbons**: see 8.11. Ask "Are you sure?" first.
  - **Find Ratings (n)** (Phase 9.7), a fourth big button: a carousel of shown books with no stars, each with what to search on commonsensemedia.org and the Star Rating cell to type into. Nothing opens on the kiosk. It never raises the owl or a badge.
  - **Full Screen** (Phase 9): enters or leaves the browser's full screen. Reloading leaves full screen, so it is tapped again after the kiosk restarts. If the browser refuses or does not answer within 1.5 seconds, show "The browser said no. Press F11 instead."
- **Close panel**.

### 11.4 Setup page

- **Template link / Create a Template:** opens the template's "make a copy" URL (`config.js` constant `TEMPLATE_COPY_URL`; it copies the master sheet itself, so the master is the template) in a new tab.
- Short publishing steps: File → Share → Publish to web → Entire Document → tick Automatically republish → Publish → copy the link.
- **Paste box** for the published link, a **Connect** button, and the result ("Connected. Found 42 books." or a plain error).
- **Check connections** (6.5).
- **Last synced** time, and the currently connected sheet key (shortened).
- **Disconnect** (with confirmation), for moving to a different sheet.

### 11.5 Things to Check page

- A **carousel** of flag cards, one per problem, with left and right arrow buttons and swipe.
- New cards show a **!** until they have been displayed once.
- The count on the main screen updates as problems are fixed and synced.

### 11.6 Summaries to Review page

- A **carousel** of auto-found summaries waiting for approval. Each card: cover, title, author, the summary, where it came from, and the "Read this one carefully" note when relevant.
- Large **check** (approve) and **X** (reject) buttons. After either, move to the next card. The count updates immediately.
- Keep it simple: no snapping behaviour beyond a normal carousel; make sure a tap on the buttons never triggers a swipe.

---

## 12. Local storage

All keys are prefixed `bookspotlight:`. Wrap every read and write in try/catch and behave sensibly if storage is empty or unavailable.

| Key | Contents |
| --- | --- |
| `sheetKey` | The published sheet key |
| `lookupCache` | Per book: cover URL, source, summary, rating, pages, year, looked-up time |
| `approvals` | Approved summary hashes per book |
| `rejections` | Rejected summary hashes per book |
| `firstSeen` | First-seen timestamp per book |
| `lastShown` | Last-shown timestamp per book, for fairness |
| `seenCards` | Ids of flag cards already displayed |
| `surprise` | Current period id, book key and slot |
| `pauseUntil` | Pause Rotation end time |
| `switches` | Sound on/off and volume |
| `emptySpotLastAnim` | Last empty-spot animation time |

---

## 13. Sound, motion and text size

- **Sounds:** `assets/sounds/page-flip.mp3` (book opens) and `assets/sounds/whoosh.mp3` (book closes), supplied by Brad. If a file is missing, play nothing and do not error. Respect the Sound switch and volume.
- **Reduced Motion** TRUE: no arrival animations (fade only), no wiggles, no spotlight sweeps, no ambient background motion, simple fades for opening and closing books.
- **Text Size** affects only the open book view (7.4).

---

## 14. Kiosk hardening and performance

- Disable the context menu, text selection, image dragging, double-tap zoom and pinch zoom (`touch-action: manipulation`, viewport meta).
- Debounce rapid taps; a second tap while a book is opening is ignored.
- Preload covers for the visible shelf; lazy-load others. Use the browser's image cache.
- Keep animations on `transform` and `opacity`. Target 60 fps on a modest school PC.
- No memory growth over a full school day: clean up timers and listeners when views change.

---

## 15. Copy

All text in `js/strings.js`. No em dashes. Student-facing text is short and warm. Adult-facing text is plain and specific, and always says where to fix things ("in the sheet").

---

## 16. Out of scope for now

- Reading level column (possible later).
- Popularity stats, hearts or any student input beyond browsing.
- Offline storage of sheet data between sessions.
- Writing anything back to the Google Sheet.
