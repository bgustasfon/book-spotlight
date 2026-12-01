# Book Spotlight: Claude Code Instructions

Book Spotlight is a touchscreen library kiosk. Students browse featured books on themed digital shelves, tap a book to read about it, and discover new reads. Everything the kiosk shows comes from one published Google Sheet that the librarian edits from any computer.

Read these before writing code:

- `docs/SPEC.md`: the full product and technical spec. It is the source of truth.
- `docs/BUILD_PLAN.md`: the phased plan. Build one phase at a time.
- `docs/ASSETS.md`: art and sound file names, sizes and placeholder rules.

Project skills in `.claude/skills/`:

- `phase-checkpoint`: run at the end of every phase.
- `kiosk-qa`: hands-on touchscreen checks before finishing any phase that changes what people see.
- `add-scene-art`: use when Brad supplies student art pieces, scans or sounds. It also records artist credits.
- `deploy-pages`: publish to GitHub Pages, only when Brad asks.

If the `frontend-design` plugin is installed, use it for visual polish only. The layout, slot positions, scenes and behaviour in `docs/SPEC.md` always win over its suggestions.

## How to work

1. Build **one phase at a time**, in order. At the end of each phase, stop, summarise what was built, list anything you could not finish or had to guess, and wait for review before starting the next phase.
2. When the spec is silent or ambiguous, choose the simplest option that matches the spec's intent, write the decision in `docs/DECISIONS.md`, and mention it in your phase summary.
3. Never change the Google Sheet's structure, tab names, column headers or setting labels. The kiosk adapts to the sheet, not the other way round.
4. Keep the app runnable after every phase, with demo data if no sheet is connected.

## Stack and constraints

- **Plain HTML, CSS and JavaScript ES modules. No framework, no build step, no npm runtime dependencies.** It must run as static files on GitHub Pages.
- **No external CDNs, web fonts or scripts.** The kiosk runs behind a school content filter. Everything ships in the repository. Use a system font stack, or self-hosted font files in `assets/fonts/` if a display font is wanted.
- The only network calls allowed are: the published Google Sheet CSV URLs, and the book lookup sources listed in SPEC section 6.
- Runs full screen in Chrome on a landscape touchscreen of unknown resolution. Build on a fixed 1920 x 1080 "stage" scaled to fit the screen (SPEC section 7.1).
- Must work with touch **and** mouse. Hover effects exist for mouse users, but nothing may depend on hover.
- Local development: `python3 -m http.server 8000` from the repo root, then open `http://localhost:8000/?demo=1`.

## File structure

```
index.html
css/
  base.css          stage, layout, typography, reset
  shelves.css       grid, books, bottom bar, open book view
  panel.css         teacher panel
  scenes.css        scene placeholders and decorations
js/
  main.js           boot, routing between views, timers
  config.js         constants: tab gids, template URL, storage keys, timings
  sheet.js          published-sheet URL handling, CSV fetch, parsing
  settings.js       read settings by label, defaults, limits, clamping
  books.js          book rows, validation, status, genres
  lookup.js         cover, summary, rating lookup with source fallbacks and cache
  flags.js          every flag: detection, card text, cell reference
  shelf.js          slot assignment, Spotlight composition, Shelf Refresh, surprise picks
  themes.js         Theme Calendar resolution, scenes registry, seasonal touches
  ui/
    stage.js        scaling, bottom bar, grid rendering
    openBook.js     open book view, recommendations
    emptySpots.js   empty spot rendering and tap animations
    panel.js        teacher panel: gesture, passcode, pages, carousels, switches
    animations.js   arrival animations, wiggles, spotlight sweep
  storage.js        localStorage wrapper with namespaced keys
  sound.js          sound playback, mute and volume
assets/
  scenes/           one folder per scene of student art pieces (see docs/ASSETS.md)
  touches/          seasonal decoration pieces
  credits.json      student artist credits
  sounds/           page-flip, whoosh (supplied by Brad)
  icons/            owl, ribbons, stand-in cover frame
demo/
  books.csv         sample Books tab
  settings.csv      sample Settings tab
docs/
  SPEC.md  BUILD_PLAN.md  ASSETS.md  DECISIONS.md
```

## Code style

- Small modules with clear names. Pure functions for logic (parsing, slot assignment, theme resolution, flag detection) so they can be tested without the DOM.
- Add a lightweight test page, `tests.html`, that runs the pure-logic modules against fixtures and prints pass or fail. Add tests for every rule in SPEC sections 4, 8, 9 and 10.
- All on-screen text lives in one place, `js/strings.js`, so wording can be changed easily.
- **On-screen and panel copy must not use em dashes.** Use commas, colons or full stops instead. Keep student-facing text short and friendly. Keep adult-facing text plain and specific.
- Comment the "why", not the "what".

## Definition of done for every phase

- Works in Chrome at 1920 x 1080 and at 1366 x 768, with touch emulation and with a mouse.
- `tests.html` passes.
- No console errors in demo mode or with a real sheet.
- The phase checklist in `docs/BUILD_PLAN.md` is met, and the summary to Brad lists anything not met.
