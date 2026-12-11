# Book Spotlight

A touchscreen library kiosk. Students browse featured books on themed shelves, tap a book to read about it, and find their next read. Everything it shows comes from one published Google Sheet that you edit from any computer.

- **Live kiosk:** https://bgustasfon.github.io/book-spotlight/ (once it's published, see "Publishing")
- **Demo with sample books:** add `?demo=1` to the address, for example https://bgustasfon.github.io/book-spotlight/?demo=1

## Running it on your Mac

1. Open Terminal and start a small web server in this folder:

   ```bash
   cd ~/Desktop/"claude code things"/book-spotlight-spec && python3 -m http.server 8001
   ```

2. In Chrome, open http://localhost:8001/?demo=1 for the sample books, or http://localhost:8001/ for your own sheet.
3. Press Ctrl + C in Terminal to stop the server.

Opening `index.html` by double-clicking won't work; the kiosk needs the web server.

## Setting up the kiosk computer

1. Open the live kiosk link in Chrome and make it full screen: tap **Full Screen** in the teacher panel, or press F11 on Windows. Reloading the page leaves full screen, so tap it again after a restart.
2. **Open the teacher panel:** press and hold the top right corner of the screen for 5 seconds. If Passcode Lock is TRUE in the sheet, enter the passcode.
3. Go to **Setup**. Tap **Create a Template** to make your own copy of the blank master sheet, add your books to the copy, publish it, then paste its **Publish to web** link and tap **Connect**. The steps are shown on that page. Keep the master sheet itself blank: every template is a copy of it.
4. Tap **Check connections** to see that the school network lets the kiosk reach the sheet and the book lookup sites.

The kiosk remembers the sheet. It checks the sheet for changes every 5 minutes. **Refresh Now** in the panel loads changes straight away.

## Day to day

Everything happens in the Google Sheet: add books, pick genres, change settings and theme dates. The Lookup Sources card on the Settings tab sets where the kiosk looks for covers, summaries and star ratings, in order, and holds an optional Google Books key. There are 15 genres, each with its own room: Adventure & Fantasy, Sci-Fi, Mystery & Thrillers, Horror, Realistic Fiction, Graphic Novels, Romance, Sports, Historical Fiction, Humor, Manga, Dystopian, Supernatural, Non-Fiction and Novels in Verse. Three more tabs have rooms too: **New to SGMS** (the newest books, from the bottom of the Books tab), **Author Spotlight** (books by the Featured Author typed on the Settings tab) and **Monthly Read** (books marked Yes in the Monthly Read column). Teachers can recommend books: a name in the Teacher Pick column puts a book on the **Teacher Picks** tab, and its open book shows "Recommended by" with the teacher's note from Why I Recommend It. Tab 1 to 20 in Settings set the order of Teacher Picks and the genres on the bottom bar, which shows 7 at a time with a Next Page button. Sheets that still use the old names (Scary Stories, Real Life, True Stories) keep working. The teacher panel has:

- **Things to Check:** problems found in the sheet, each saying which cell to fix. A card disappears on the next sync after you fix it.
- **Summaries to Review:** summaries the kiosk found online. A book only goes on the shelves once you approve its summary, or type your own summary in the sheet.
- **Switches** (saved on this kiosk only): Sound and volume, **Pause Rotation** (stops the shelves changing for Pause Length minutes), **Clear New Ribbons** and **Full Screen**.

The tiny owl in the top right corner means there's something new to look at in the panel. Turn it off with Owl Alert in the sheet.

## Publishing (GitHub Pages)

This folder is your git copy of the `book-spotlight` repository. You publish with GitHub Desktop:

1. Open GitHub Desktop and choose the `book-spotlight` repository (this folder).
2. Check the list of changed files. Untick `.DS_Store`.
3. Type a short summary, click **Commit to main**, then **Push origin**.
4. The first time only: on github.com, open the repository, then **Settings**, then **Pages**. Set **Source** to "Deploy from a branch", branch `main`, folder `/ (root)`, and click Save. The repository must be **public** for free GitHub Pages.
5. After a push, the live kiosk updates within a minute or two. On the kiosk, press Ctrl + Shift + R to load the new version.

`Background Information/` is listed in `.gitignore`, so your manual and master sheet never go online.

## Changing wording

Every word students and adults see on the kiosk is in **`js/strings.js`**. Change the text between the quotes and keep the quotes. Please don't use em dashes in on-screen text (commas, colons or full stops work instead).

Wording that you change often, such as the Banner Title and the empty spot sayings, lives in the sheet's Settings tab instead.

## Adding student art

Claude drew every piece of scenery as SVG files in `assets/scenes/`. A student's drawing can replace any single piece: a room's background, its sign, a shelf, or a moving extra. Ask Claude Code to "add scene art" and give it the files and the artist's first name and last initial. It will:

- name the file to match the piece it replaces (for example `assets/scenes/room-sci-fi/sign.png`),
- add the artist to `assets/credits.json`, which also tells the kiosk to use the file,
- check it lines up with the shelves at `/?demo=1&scene=room-sci-fi&grid=1`.

Claude's own drawing stays in the folder as a backup. When `credits.json` has at least one artist, a small **Art by** button appears at the right of the bookmarks.

File names and sizes are in `docs/ASSETS.md`.

## Adding sounds

Put two short, gentle sounds in `assets/sounds/`:

- `page-flip.mp3`: plays when a book opens
- `whoosh.mp3`: plays when a book closes

Sound starts off on every kiosk. Turn it on in the teacher panel's Switches; you'll hear the page flip at the chosen volume. If a file is missing, the kiosk stays silent.

## Handy addresses for checking things

| Address ending | What it does |
| --- | --- |
| `?demo=1` | Sample books, no sheet needed |
| `?demo=flags` | Sample settings full of mistakes, to see Things to Check cards |
| `?scene=room-sci-fi` | Shows one scene on every page (scene names are in `docs/ASSETS.md`) |
| `?date=2026-10-31` | Shows the theme for that day |
| `?grid=1` | Draws the book slots, sign area and red shelf lines over the scene |
| `tests.html` | Runs the automatic checks; it should say every test passed |
| `debug.html?debug=1` | What the kiosk reads from the sheet (setup tool) |
| `connection-test.html?debug=1` | Tries every network call from the school network (setup tool) |

These can be combined, for example `?demo=1&scene=room-scary-stories&grid=1`.

## Known gaps

See the end of `docs/BUILD_PLAN.md` (Phase 7) for the full list. In short:

- **Seasonal scenes and genre-room decorations** are not drawn yet (Phase 8). On a seasonal date the kiosk shows the standard shelves, so nothing looks broken.
- **Sounds** need the two files above.

## For developers

Plain HTML, CSS and JavaScript modules, with no build step and no outside libraries, so it runs on GitHub Pages and behind the school filter. Start with `CLAUDE.md`, then `docs/SPEC.md` (the source of truth), `docs/BUILD_PLAN.md` and `docs/DECISIONS.md`.
