---
name: draw-scene-art
description: Draws or revises Claude's SVG art for Book Spotlight: scene backgrounds, signs, surfaces, extras, the shared empty spot tent card and seasonal decorations. Use whenever a phase calls for scene art, when Brad asks for a room or season to be drawn or changed, or when a piece looks off at ?grid=1.
---

# Drawing scene art (SVG)

Claude's art is the default look for every scene. Students may later replace any piece, so each piece must stand on its own. File names, folders, sizes and the loading order are in `docs/ASSETS.md`; what each scene shows is in SPEC 9.4. Never use image-generation services or embed raster images.

## Style guide

- **Look:** flat storybook illustration. Simple shapes, soft shading with 2 or 3 flat tones per object, no photo realism, no gradients heavier than a gentle sky or wall wash.
- **Palette:** 5 to 6 colours per scene, defined once at the top of the SVG as CSS variables or a `<style>` block, and recorded in that scene's registry entry (SPEC 9.4) so placeholders, the tent card tint and the sign text colour match.
- **Lines:** one consistent outline weight across the whole project (about 4 px at 1920 x 1080), rounded joins, a dark tone from the scene palette rather than pure black.
- **Mood:** friendly and calm for ages 11 to 14. Scary Stories is spooky-cute, never gory or frightening.
- **No text** in any piece. The kiosk draws the Banner Title on the sign and the sayings on the tent card. Comic effects like ZAP! in Graphic Novels are drawn as burst shapes with letter-like marks, not real words, unless Brad asks.

## Layout rules (stage pixels)

- **Background (`0 0 1920 1080`):** keep the book area calm. The three rows of books sit around x 560 to 1360, from y 140 to 910 (see `js/config.js`); put busy detail at the edges, behind the sign, and in the gaps between rows. The bottom 150 px is hidden by the bookmarks bar. Leave the sign area (560, 30, 800, 110) uncluttered.
- **Sign (`0 0 1600 220`):** blank, transparent outside its shape, with a calm middle 80% for the Banner Title. Make sure the scene's sign text colour has a contrast ratio of at least 4.5:1 against it.
- **Surfaces (`0 0 2000 <height>`):** the standing edge is the very top of the `viewBox`, so it lands on the red line. Keep anything that rises above the standing edge out of the top-level shape; never let a surface cover a book.
- **Tent card (`0 0 320 480`, `assets/scenes/shared/empty-spot.svg`, shown at 160 x 240):** light, neutral colours with one fill group tagged so the code can tint it per scene; a clear blank panel for the saying. It must not look like a book cover.
- **Extras:** each in its own `extra-<name>.svg`, sized tightly to the object, with any moving parts in named groups so CSS can animate them.
- **Decorations (Phase 8, `0 0 240 240`):** a single object, readable when shrunk to 110 x 110.

## File rules

- Under 150 KB per file. Prefer simple paths and `<use>` for repeats; round coordinates to 1 decimal place.
- No external references, scripts, fonts, filters that blur large areas, or embedded images.
- Add `aria-hidden="true"` to the root element; the art is decorative.

## Checking each piece

1. Serve the project (`python3 -m http.server 8001`) and open `/?demo=1&scene=<scene-id>&grid=1` in the built-in browser.
2. Take a screenshot. Check: each surface sits on its red line in all three rows, the sign sits in the sign area, no art covers a book slot, and the bottom bar doesn't hide anything important.
3. Check the sign text and the tent card saying for contrast with the a11y-enforcer `contrast` skill, if installed.
4. Use the `frontend-design` skill for visual polish only. The layout rules above and SPEC always win.
5. Check Reduced Motion: extras stop moving.
6. Tell Brad what you drew, show the preview link, and list the files added or changed, so he can commit them in GitHub Desktop.
