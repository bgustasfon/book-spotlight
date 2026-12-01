# Book Spotlight: Art and Sound Guide

The scene art is being made by students in the school's art classes, as separate pieces that the kiosk layers into place (SPEC 9.5). Art arrives in batches over time. Until a piece arrives, the kiosk shows a placeholder for that piece only. Dropping a correctly named file into the right folder must replace its placeholder automatically, with no code changes.

## The pieces in every scene

| Piece | File name | Size to aim for | Notes |
| --- | --- | --- | --- |
| Background | `background` | 1920 x 1080 or larger, 16:9 | Walls, windows, sky. Books cover much of the middle; detail belongs around the edges and between rows. The bottom 150 px is covered by the bookmarks bar. |
| Sign | `sign` | about 1600 x 220, transparent | Drawn blank. The kiosk writes the Banner Title on it. |
| Surfaces | `surface-top`, `surface-middle`, `surface-bottom` | about 2000 wide, transparent | What books stand on. Scaled to 1000 px wide on screen. A scene can supply one `surface` file to use on all three rows (the No Theme wooden shelf works this way). |
| Empty spot | `empty-spot` | about 420 x 600, transparent | One object, book-shaped. The kiosk adds the saying. |
| Extras (optional) | `extra-<name>`, e.g. `extra-robot` | any, transparent | Small things the kiosk can move gently. |

Formats: WebP, PNG or JPG. Everything except backgrounds needs a transparent background. The kiosk tries `.webp`, then `.png`, then `.jpg`.

## Folders

```
assets/
  scenes/
    no-theme/
      background.webp  sign.png  surface.png  empty-spot.png
    room-sci-fi/
      background.webp  sign.png  surface-top.png  surface-middle.png
      surface-bottom.png  empty-spot.png  extra-robot.png
    season-winter/
      ...
  touches/
    christmas/
      top.png  middle.png  bottom.png
  credits.json
  sounds/
    page-flip.mp3  whoosh.mp3
```

**Scene folder names:** `no-theme`, `room-adventure-fantasy`, `room-sci-fi`, `room-mystery-thrillers`, `room-scary-stories`, `room-real-life`, `room-graphic-novels`, `room-true-stories`, `room-sports`, `season-back-to-school`, `season-fall`, `season-thanksgiving`, `season-halloween`, `season-christmas`, `season-winter`, `season-lunar-new-year`, `season-valentines-day`, `season-presidents-day`, `season-st-patricks-day`, `season-spring`, `season-earth-day`, `season-summer`.

**Decoration folder names** (`assets/touches/`): `back-to-school`, `fall`, `thanksgiving`, `halloween`, `christmas`, `winter`, `lunar-new-year`, `valentines-day`, `presidents-day`, `st-patricks-day`, `spring`, `earth-day`, `summer`. Each holds `top`, `middle` and `bottom`, about 240 x 240, transparent, shown at up to 110 x 110.

## Batches

Art arrives in this order. The kiosk must look finished at every stage, mixing student art with placeholders.

1. **Spotlight page, no theme:** `no-theme` (background, sign, surface, empty spot).
2. **Genre rooms:** the eight `room-*` folders.
3. **Seasonal decorations:** the 13 `touches/*` folders.
4. **Seasonal Spotlight pages:** the 13 `season-*` folders.

## Hand-drawn art

Many pieces will be drawn or painted on paper and scanned by Brad. When preparing a scan:

- Crop to the piece, straighten it, and remove the white paper background so it is transparent (backgrounds excepted). Light pencil and white areas inside a piece can disappear when the paper is removed; check edges at full size.
- Keep colours true to the original; don't over-sharpen.
- Save at the sizes above or larger. Never upscale a small scan more than 2x; ask Brad for a bigger scan instead.

## Alignment

Run `/?demo=1&scene=<scene-id>&grid=1`. The grid shows the slots, the sign area and a red line at each row's book bottom (y = 440, 680, 910). A surface's stand line (where books stand) should sit on the red line. If a drawing's standing edge is not its top edge, set that surface's stand line in the scene registry (SPEC 9.5) rather than editing the art.

## Placeholders

Each missing piece renders as its own simple placeholder:

- **Background:** a soft gradient in the scene's colours, with a small corner label such as "Placeholder: Sci-Fi room".
- **Sign:** a plain rounded panel.
- **Surface:** a simple plank shape in the scene's colours at the right height.
- **Empty spot:** a simple card with the saying.
- **Decorations and extras:** nothing, until art arrives.

Placeholders should look tidy enough to show students.

## Credits

Every piece added gets a line in `assets/credits.json` (SPEC 7.5): the artist's **first name and last initial only**, the piece, and the scene id. Ask Brad for the artist of any piece he hasn't named.

## Icons

Code-drawn or simple SVG is fine: the tiny owl (`assets/icons/owl.svg`), the New and Surprise Pick ribbons, and the Art by palette icon.

## Sounds

- `assets/sounds/page-flip.mp3`: plays when a book opens.
- `assets/sounds/whoosh.mp3`: plays when a book closes.
- Keep each under 1 second and gentle; the library should stay calm. Sound starts off on every kiosk until switched on in the teacher panel.
