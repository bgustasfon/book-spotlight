---
name: kiosk-qa
description: Hands-on quality check for the Book Spotlight touchscreen kiosk. Use before finishing any phase that changes what students or the librarian see, after UI changes, or when Brad reports something "acting weird" on the touchscreen.
---

# Kiosk QA checklist

Test in Chrome with device emulation (touch on) and again with a mouse. Use `/?demo=1` unless a real sheet is needed.

## Screens and scaling
- [ ] 1920 x 1080, 1366 x 768, and a non-16:9 window: the stage scales and letterboxes, nothing is cut off.
- [ ] `?grid=1`: books sit exactly in their slots on every scene; the sign text sits in the sign area.

## Student abuse test
- [ ] Tap one book 10 times fast: only one book opens.
- [ ] Tap several books at once: no overlapping open books.
- [ ] Tap every bookmark rapidly: the correct page ends up showing, with no stuck animations.
- [ ] Tap an empty spot repeatedly: one animation, then wiggles during the cooldown.
- [ ] Long-press anywhere except the top right corner: nothing happens (no context menu, no text selection, no zoom).

## Timers (shorten them in demo settings to test)
- [ ] Idle Reset returns to the Spotlight page, closes any open book, and closes the teacher panel.
- [ ] Open Book Auto-Close closes an untouched book.
- [ ] Shelf Refresh waits while a book is open, then 15 seconds after it closes, and never swaps the book just closed.

## Settings that change the look
- [ ] Reduced Motion TRUE: no arrival animations, wiggles, sweeps or ambient motion.
- [ ] Text Size Large and Extra Large: only the open book's text grows, and nothing overflows.
- [ ] Sound off by default; on plays page-flip and whoosh; missing sound files cause no errors.

## Teacher panel
- [ ] The corner hold opens it only after 5 seconds; nothing visible to students before that.
- [ ] The passcode works, wrong codes shake, and lockout starts after 5 tries.
- [ ] Counts and badges update live; the owl shows only when something is unseen and Owl Alert is TRUE.

## Health
- [ ] No console errors or warnings.
- [ ] Leave it running 30 minutes in demo mode: memory in Chrome's Task Manager stays steady.

Report results as a short pass and fail list, and fix failures before ending the phase.
