# Book Spotlight: Art and Sound Guide

Claude draws a finished SVG version of every art piece, so the kiosk looks complete from the start. Students in the school's art classes can replace any piece with their own, one piece at a time (SPEC 9.5). The kiosk layers the pieces into place. A correctly named student file in the right folder, plus its line in `assets/credits.json` (with the `file` field), replaces Claude's version of that piece automatically, with no code changes.

## Where each piece comes from

For every piece, the kiosk tries, in order:

1. **Student art:** `<name>.webp`, then `<name>.png`, then `<name>.jpg`, if `credits.json` lists that file for the scene.
2. **Claude's art:** `<name>.svg`, drawn with the `draw-scene-art` skill.
3. **Code placeholder:** see "Placeholders" below. This only shows if both are missing.

Never delete Claude's `.svg` when student art arrives. If the student file is removed later, Claude's art comes back.

## The pieces in every scene

| Piece | File name | Size to aim for | Notes |
| --- | --- | --- | --- |
| Background | `background` | 1920 x 1080 or larger, 16:9 | Walls, windows, sky. Books cover much of the middle; detail belongs around the edges and between rows. The bottom 150 px is covered by the bookmarks bar. |
| Sign | `sign` | about 1600 x 220, transparent | Drawn blank. The kiosk writes the Banner Title on it. |
| Surfaces | `surface-top`, `surface-middle`, `surface-bottom` | about 2000 wide, transparent | What books stand on. Scaled to 1000 px wide on screen. A scene can supply one `surface` file to use on all three rows (the No Theme wooden shelf works this way). |
| Extras (optional) | `extra-<name>`, e.g. `extra-robot` | any, transparent | Small things the kiosk can move gently with CSS. |

The **empty spot** is not a per-scene piece. Every scene uses the same folded paper tent card, drawn once by Claude at `assets/scenes/shared/empty-spot.svg` (about 320 x 480, shown at 160 x 240) and tinted from each scene's palette in code (SPEC 8.10). A student can replace it with `assets/scenes/shared/empty-spot.png` (or `.webp`/`.jpg`); keep it light in colour so the tint shows.

**Student formats:** WebP, PNG or JPG. Everything except backgrounds needs a transparent background.

**Claude's SVGs:** each `viewBox` matches the size above (for example `0 0 1920 1080` for a background, `0 0 1600 220` for a sign, `0 0 2000 <height>` for a surface, `0 0 320 480` for the tent card). Aim for under 150 KB each. No embedded raster images, external references or fonts; no text except where the kiosk adds it.

## Folders

```
assets/
  scenes/
    shared/
      empty-spot.svg
    no-theme/
      background.svg  sign.svg  surface.svg
    room-sci-fi/
      background.svg  sign.svg  surface-top.svg  surface-middle.svg
      surface-bottom.svg  extra-robot.svg
      sign.png                <- a student's sign, replaces sign.svg
    season-winter/            (Phase 8)
      ...
  touches/                    (Phase 8)
    christmas/
      top.svg  middle.svg  bottom.svg
  credits.json
  sounds/
    page-flip.mp3  whoosh.mp3
```

**Scene folder names:** `no-theme`, `room-adventure-fantasy`, `room-sci-fi`, `room-mystery-thrillers`, `room-scary-stories` (Horror), `room-real-life` (Realistic Fiction), `room-graphic-novels`, `room-true-stories` (Non-Fiction), `room-sports`, the Phase 9 rooms `room-romance`, `room-historical-fiction`, `room-humor`, `room-manga`, `room-dystopian`, `room-supernatural`, the Phase 11 rooms `room-novels-in-verse`, `room-new-to-sgms` (its background embeds the SGMS logo as a data URI, since an SVG in an `<img>` can't load other files), `room-author-spotlight` (with a `nameplate` box for the author's name), `room-monthly-read`, and for Phase 8: `season-back-to-school`, `season-fall`, `season-thanksgiving`, `season-halloween`, `season-christmas`, `season-winter`, `season-lunar-new-year`, `season-valentines-day`, `season-presidents-day`, `season-st-patricks-day`, `season-spring`, `season-earth-day`, `season-summer`.

**Decoration folder names** (`assets/touches/`, Phase 8): `back-to-school`, `fall`, `thanksgiving`, `halloween`, `christmas`, `winter`, `lunar-new-year`, `valentines-day`, `presidents-day`, `st-patricks-day`, `spring`, `earth-day`, `summer`. Each holds `top`, `middle` and `bottom`, about 240 x 240, transparent, shown at up to 110 x 110.

## Order of work

Claude draws the art in this order. The kiosk must look finished at every stage.

1. **Phase 2:** the shared tent card.
2. **Phase 6:** `no-theme`, then the eight `room-*` scenes.
3. **Phase 9:** the six new `room-*` scenes, two at a time.
4. **Phase 8 (after launch):** the 13 `season-*` scenes and the 13 `touches/*` sets.

Student pieces can arrive at any time and replace Claude's pieces one at a time (the `add-scene-art` skill).

## Hand-drawn student art

Many student pieces will be drawn or painted on paper and scanned by Brad. When preparing a scan:

- Crop to the piece, straighten it, and remove the white paper background so it is transparent (backgrounds excepted). Light pencil and white areas inside a piece can disappear when the paper is removed; check edges at full size.
- Keep colours true to the original; don't over-sharpen.
- Save at the sizes above or larger. Never upscale a small scan more than 2x; ask Brad for a bigger scan instead.

## Alignment

Run `/?demo=1&scene=<scene-id>&grid=1`. The grid shows the slots, the sign area and a red line at each row's book bottom (y = 380, 645, 910). A surface's stand line (where books stand) should sit on the red line. For Claude's SVGs, draw the standing edge at the top of the `viewBox`. If a student drawing's standing edge is not its top edge, set that surface's stand line in the scene registry (SPEC 9.5) rather than editing the art.

## Placeholders

Only used if a piece has neither student art nor Claude's SVG (for example while a phase is in progress):

- **Background:** a soft gradient in the scene's colours, with a small corner label such as "Placeholder: Sci-Fi room".
- **Sign:** a plain rounded panel.
- **Surface:** a simple plank shape in the scene's colours at the right height.
- **Empty spot:** a simple card with the saying.
- **Decorations and extras:** nothing.

Placeholders should look tidy enough to show students.

## Credits

Every **student** piece added gets a line in `assets/credits.json` (SPEC 7.5): the artist's **first name and last initial only**, the piece, the scene id (`shared` for the tent card, `touches-<theme>` for decorations) and the `file` name. The kiosk only shows student files listed here. Ask Brad for the artist of any piece he hasn't named. Claude's art is not credited.

## Icons

Code-drawn or simple SVG: the tiny owl (`assets/icons/owl.svg`), the New and Surprise Pick ribbons, and the Art by palette icon.

## Sounds

- `assets/sounds/page-flip.mp3`: plays when a book opens.
- `assets/sounds/whoosh.mp3`: plays when a book closes.
- Both came from Brad's `Sound Effects` folder (Page Turn 1 and woosh; the folder itself is gitignored). The page flip also plays when a recommended book turns the page. The whoosh is 1.9 seconds, longer than the 1-second guideline; it is kept as supplied.
- Keep each under 1 second and gentle; the library should stay calm. Sound starts off on every kiosk until switched on in the teacher panel.
