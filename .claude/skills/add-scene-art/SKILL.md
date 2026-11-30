---
name: add-scene-art
description: Adds Brad's artwork or sound files to Book Spotlight and checks they line up. Use when Brad provides background images, empty spot images, decoration images or sound files, or says "I made the art for" any room or season.
---

# Adding art and sounds

Follow `docs/ASSETS.md` for exact file names, sizes and positions.

1. **Name and place files** exactly as listed in `docs/ASSETS.md`. If Brad's file has a different name, rename it (tell him which). Scenes go in `assets/scenes/`, empty spots in `assets/scenes/empty/`, decorations in `assets/scenes/touches/`, sounds in `assets/sounds/`.
2. **Check size.** Backgrounds must be 1920 x 1080. If not, tell Brad the actual size and ask before resizing or cropping, since cropping can move the shelves.
3. **Optimise.** Convert large PNG or JPG backgrounds to WebP (quality around 85) if a tool is available, keeping the original name stem. Aim for under 500 KB per background. Keep the originals out of the repo unless Brad asks.
4. **Check alignment.** Open `/?demo=1&scene=<scene-id>&grid=1`. Confirm the shelf tops line up with the book bottoms in all three rows and the sign sits in the sign area. If they are off, report by how many pixels and in which direction, so Brad can adjust his art. Do not move the slots: they are fixed for every scene.
5. **Check the placeholder is gone** and nothing else changed.
6. **Sounds:** check they are short and quiet enough for a library. Do not change their volume without asking.
7. Summarise for Brad: what was added, any renames, any alignment problems, and the preview links.
