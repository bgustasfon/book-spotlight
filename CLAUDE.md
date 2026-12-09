# Book Spotlight: Claude Code Instructions

Book Spotlight is a touchscreen library kiosk. Students browse featured books on themed digital shelves, tap a book to read about it, and discover new reads. Everything the kiosk shows comes from one published Google Sheet that the librarian edits from any computer.

Read these before writing code:

- `docs/SPEC.md`: the full product and technical spec. It is the source of truth.
- `docs/BUILD_PLAN.md`: the phased plan. Build one phase at a time.
- `docs/ASSETS.md`: art and sound file names, sizes and placeholder rules.

Project skills in `.claude/skills/`:

- `phase-checkpoint`: run at the end of every phase.
- `kiosk-qa`: hands-on touchscreen checks before finishing any phase that changes what people see.
- `draw-scene-art`: use whenever you draw or change Claude's SVG art for a scene, sign, surface, empty spot, extra or decoration.
- `add-scene-art`: use when Brad supplies student art pieces, scans or sounds. It also records artist credits.
- `deploy-pages`: publish to GitHub Pages, only when Brad asks.

If the `frontend-design` plugin is installed, use it for visual polish only. The layout, slot positions, scenes and behaviour in `docs/SPEC.md` always win over its suggestions.

## Working folder

This folder **is** Brad's git clone of the `book-spotlight` repo (remote `origin`, branch `main`). Brad commits and pushes himself with GitHub Desktop, using this folder. Read-only git commands (`git status`, `git diff`, `git log`) are fine for working out what changed. Never commit, push, pull, switch branches or otherwise change git state unless Brad asks in chat. At the end of every phase or change, list the files created, changed or deleted, and suggest a commit message, so he can check them in GitHub Desktop before committing.

The older copy at `Documents/GitHub/book-spotlight` is no longer used. Don't edit it or tell Brad to copy files into it.

`Background Information/` holds Brad's reference documents (the manual, the master sheet and his build guide). It is listed in `.gitignore` so it never reaches the public repo. Read them for context, but never move them into the kiosk or remove them from `.gitignore`.

## How to work

1. Build **one phase at a time**, in order. At the end of each phase, stop, summarise what was built, list anything you could not finish or had to guess, and wait for review before starting the next phase.
2. When the spec is silent or ambiguous, choose the simplest option that matches the spec's intent, write the decision in `docs/DECISIONS.md`, and mention it in your phase summary.
3. Never change the Google Sheet's structure, tab names, column headers or setting labels. The kiosk adapts to the sheet, not the other way round.
4. Keep the app runnable after every phase, with demo data if no sheet is connected.

## Stack and constraints

- **Plain HTML, CSS and JavaScript ES modules. No framework, no build step, no npm runtime dependencies.** It must run as static files on GitHub Pages.
- **No external CDNs, web fonts or scripts.** The kiosk runs behind a school content filter. Everything ships in the repository. Use a system font stack, or self-hosted font files in `assets/fonts/` if a display font is wanted.
- **Animation: no libraries.** Use CSS keyframes and transitions, and the browser's built-in Web Animations API (`element.animate()`) for multi-step sequences such as the paper airplane or the Surprise Me sweep. Animate only `transform` and `opacity`. Every animation has a plain fade fallback for Reduced Motion. Shared helpers live in `js/ui/animations.js`.
- **Art: Claude draws it as SVG.** Every scene piece has a Claude-drawn `.svg` in its folder (see `docs/ASSETS.md` and the `draw-scene-art` skill). A student's `.webp`, `.png` or `.jpg` with the same name always wins over the `.svg`. Never generate raster images or call image-generation services.
- The only network calls allowed are: the published Google Sheet CSV URLs, and the book lookup sources listed in SPEC section 6.
- Runs full screen in Chrome on a landscape touchscreen of unknown resolution. Build on a fixed 1920 x 1080 "stage" scaled to fit the screen (SPEC section 7.1).
- Must work with touch **and** mouse. Hover effects exist for mouse users, but nothing may depend on hover.
- Local development: `python3 -m http.server 8001` from the repo root, then open `http://localhost:8001/?demo=1`. Port 8001, because Brad often has another project's server running on 8000.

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
  idle.js           Idle Reset and Open Book Auto-Close timers (injectable, for tests)
  config.js         constants: tab gids, template URL, storage keys, timings
  csv.js            CSV parser and A1 cell references
  sheet.js          published-sheet URL handling, CSV fetch, discovery, polling
  settings.js       read settings by label, defaults, limits, clamping
  books.js          book rows, validation, status, genres
  lookup.js         cover, summary, rating lookup with source fallbacks and cache
  summaries.js      summary cleaning, approvals and rejections, the visibility rule
  catalog.js        joins sheet books, lookups and approvals: what students see, cover and summary cards
  flags.js          turns problems found by books.js and settings.js into cards: text and cell reference
  panelState.js     teacher panel logic: corner hold, keypad lockout, unseen badges and owl, switches, first seen
  connections.js    Check connections: sheet and each lookup source
  shelf.js          pools, tabs, slot assignment, empty-spot sayings
  rotation.js       Spotlight composition, fairness, surprise picks, Shelf Refresh, ribbons, recommendations
  themes.js         scenes registry, theme resolution (Auto, Seasonal, No Theme), seasonal touches
  ui/
    stage.js        scaling, bottom bar, grid rendering
    scene.js        layered scene art: which file each piece uses, placeholders, crossfades
    covers.js       real cover images over stand-in cloth covers
    openBook.js     open book view, recommendations
    emptySpots.js   empty spot rendering and tap animations
    panel.js        teacher panel: gesture, passcode, pages, carousels, switches
    credits.js      Art by screen: reads assets/credits.json, groups artists by scene
    animations.js   arrival animations, wiggles, spotlight sweep
  storage.js        localStorage wrapper with namespaced keys
  sound.js          sound playback, mute and volume
assets/
  scenes/           one folder per scene: Claude's SVG pieces, plus any student pieces (see docs/ASSETS.md)
    shared/         empty-spot.svg, the tent card every scene uses
  touches/          seasonal decoration pieces (Phase 8)
  credits.json      student artist credits (Claude's art is not credited)
  sounds/           page-flip, whoosh (supplied by Brad)
  icons/            owl, ribbons, stand-in cover frame
demo/
  books.csv         sample Books tab
  settings.csv      sample Settings tab (clean)
  settings-flags.csv  Settings tab with one mistake per settings flag (?demo=flags)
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
