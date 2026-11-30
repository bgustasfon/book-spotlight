---
name: phase-checkpoint
description: Wraps up a Book Spotlight build phase. Use at the end of every phase in docs/BUILD_PLAN.md, or when Brad asks "are we done with this phase", "check the phase" or "wrap up". Runs the checks, records decisions, and writes a plain-language summary, then stops.
---

# Phase checkpoint

Run this at the end of every phase. Do not start the next phase afterwards.

1. **Tests.** Open `tests.html` (serve the repo with `python3 -m http.server 8000`) and confirm every test passes. Fix failures before continuing.
2. **Checklist.** Go through the phase's "Done when" list in `docs/BUILD_PLAN.md`. Mark each item met or not met, with a one-line reason for anything not met.
3. **Console.** Load `/?demo=1` and confirm there are no console errors. If a real sheet is connected, load `/` too.
4. **Decisions.** Add any choice you made where the spec was silent to `docs/DECISIONS.md`: date, phase, the decision, and why.
5. **Spec drift.** If anything you built differs from `docs/SPEC.md`, list it. Never silently change behaviour the spec describes.
6. **Summary for Brad.** Write it for a teacher, not a developer:
   - What now works, in one short list he can try himself, with the exact URL to open (for example `/?demo=1&scene=room-sci-fi`).
   - What is not finished or was guessed, and why.
   - Any question he needs to answer before the next phase.
   - No jargon. No em dashes.
7. **Commit.** Commit the phase with the message `Phase N: <short title>`.
8. **Stop** and wait for Brad to say go.
