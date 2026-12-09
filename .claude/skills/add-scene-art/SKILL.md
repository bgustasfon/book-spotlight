---
name: add-scene-art
description: Adds student art pieces, Brad's scans or sound files to Book Spotlight, records artist credits, and checks the pieces line up. Use when Brad provides backgrounds, signs, surfaces, empty spots, decorations, extras or sounds, or says "I added the art for" any room or season.
---

# Adding art and sounds

`docs/ASSETS.md` is the source of truth for file names, folders, sizes and placeholders. Follow it exactly.

Every piece already has a Claude-drawn `.svg`. A student file with the same name (`.webp`, `.png` or `.jpg`) replaces it on screen once its `credits.json` entry names the file (step 5). The kiosk only loads student files listed there, so it never asks the server for missing files. **Never delete or edit Claude's `.svg`** when adding student art; it is the fallback if the student file is ever removed.

1. **Name and place files** as listed in `docs/ASSETS.md`. If a file has a different name, rename it and tell Brad the old and new names.
   - Scene pieces (`background`, `sign`, `surface` or `surface-top`/`-middle`/`-bottom`, `extra-<name>`) go in `assets/scenes/<scene-id>/`, next to Claude's `.svg` of the same name.
   - A student version of the shared empty spot tent card goes in `assets/scenes/shared/`.
   - Seasonal decorations (`top`, `middle`, `bottom`) go in `assets/touches/<theme-folder>/`.
   - Sounds go in `assets/sounds/`.
   - Use only the scene and decoration folder names listed in `docs/ASSETS.md`.
2. **Check size** against the table in `docs/ASSETS.md`. Backgrounds should be 1920 x 1080 or larger, at 16:9. If a piece is smaller than its target or a background isn't 16:9, tell Brad the actual size and ask before resizing or cropping, since cropping can move the shelves. Never upscale a scan more than 2x; ask for a bigger scan instead.
3. **Check transparency.** Everything except backgrounds needs a transparent background. If a scan still has its white paper, tell Brad rather than guessing at the cut-out, unless he asks you to remove it.
4. **Optimise.** Convert large PNG or JPG backgrounds to WebP (quality around 85) if a tool is available, keeping the name stem. Aim for under 500 KB per background. Keep the originals out of the project unless Brad asks.
5. **Record credits.** Add one entry per piece to `assets/credits.json` (SPEC 7.5): `name`, `piece`, `scene` and `file` (the file name in that scene's folder, like `"sign.png"`). Use `"scene": "shared"` for the tent card and `"touches-<theme-folder>"` for decorations. Without `file`, the piece is credited but not shown. A piece by several students gets one entry per artist, each with the same `file`. Use **first name and last initial only**, like "Maya R.". If Brad hasn't named the artist, ask. If a name looks like a full name, ask before adding it.
6. **Check alignment.** Open `/?demo=1&scene=<scene-id>&grid=1`. Confirm each surface's stand line sits on the red line in all three rows (y = 380, 645, 910) and the sign sits in the sign area. If a surface's standing edge isn't its top edge, set its stand line in the scene registry (SPEC 9.5) instead of editing the art. If something is still off, report by how many pixels and in which direction. Never move the slots: they are fixed for every scene.
7. **Check the student piece shows** in place of Claude's version of that piece only, and the rest of the scene is unchanged.
8. **Sounds:** check they are under 1 second and gentle enough for a library. Do not change their volume without asking.
9. **Summarise for Brad:** what was added, any renames, the credits added, any alignment problems, the preview links, and the list of files added or changed, so he can commit them in GitHub Desktop.
