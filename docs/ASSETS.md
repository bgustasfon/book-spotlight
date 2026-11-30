# Book Spotlight: Art and Sound Guide

Brad will supply background art and sounds later. Until then, the kiosk uses placeholders. Dropping a correctly named file into the right folder must replace its placeholder automatically, with no code changes.

## Scene backgrounds

- **Size:** 1920 x 1080 pixels, landscape. PNG or WebP (WebP preferred for file size). JPG is fine for scenes without transparency.
- **Folder:** `assets/scenes/`
- **Leave the book slots clear.** Books are drawn on top in fixed positions (SPEC 7.2). Paint the surfaces books stand on (shelves, ledges, desks, lockers) so their top edges line up with the book bottoms at y = 440, 680 and 910. Run the kiosk with `?grid=1` to see the exact rectangles over your art.
- **Leave the sign area clear of text.** The kiosk writes the Banner Title into the sign area (x 560 to 1360, y 30 to 140), so paint the sign itself but no words.
- **Bottom bar:** the area from y = 930 down is covered by the bookmarks bar. Keep important detail out of it.

| Scene | File name |
| --- | --- |
| No Theme (Spotlight) | `no-theme.webp` |
| Adventure & Fantasy | `room-adventure-fantasy.webp` |
| Sci-Fi | `room-sci-fi.webp` |
| Mystery & Thrillers | `room-mystery-thrillers.webp` |
| Scary Stories | `room-scary-stories.webp` |
| Real Life | `room-real-life.webp` |
| Graphic Novels | `room-graphic-novels.webp` |
| True Stories | `room-true-stories.webp` |
| Sports | `room-sports.webp` |
| Back to School | `season-back-to-school.webp` |
| Fall | `season-fall.webp` |
| Thanksgiving | `season-thanksgiving.webp` |
| Halloween | `season-halloween.webp` |
| Christmas | `season-christmas.webp` |
| Winter | `season-winter.webp` |
| Lunar New Year | `season-lunar-new-year.webp` |
| Valentine's Day | `season-valentines-day.webp` |
| Presidents' Day | `season-presidents-day.webp` |
| St. Patrick's Day | `season-st-patricks-day.webp` |
| Spring | `season-spring.webp` |
| Earth Day | `season-earth-day.webp` |
| Summer | `season-summer.webp` |

The kiosk should try `.webp`, then `.png`, then `.jpg` for each name.

## Empty spots and decorations

Empty spots and genre room touches start as code-drawn placeholders. Later, Brad may supply them as transparent PNGs:

- Empty spots: `assets/scenes/empty/<scene-id>.png`, 210 x 300 (the size of one book slot).
- Genre room touches: `assets/scenes/touches/<theme-id>-top.png`, `-middle.png`, `-bottom.png`, about 120 x 120.

Tap animations are built in code and animate the placeholder or the supplied image, so supplied art should be a single clear object on a transparent background.

## Placeholders

Until art arrives, each scene renders as:

- a soft gradient in the scene's colours,
- simple shapes for the three surfaces at the correct heights,
- a small label in a corner such as "Placeholder: Sci-Fi room",
- the sign area as a plain rounded panel with the Banner Title.

Placeholders should still look tidy enough to show students.

## Icons

Code-drawn or simple SVG is fine:

- `assets/icons/owl.svg`: the tiny owl (top right corner).
- New ribbon and Surprise Pick ribbon: corner ribbons in two distinct colours.

## Sounds

- **Folder:** `assets/sounds/`
- `page-flip.mp3`: plays when a book opens.
- `whoosh.mp3`: plays when a book closes.
- Keep each under 1 second and gentle; the library should stay calm. Sound starts off on every kiosk until switched on in the teacher panel.
