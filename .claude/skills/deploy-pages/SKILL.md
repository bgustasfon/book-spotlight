---
name: deploy-pages
description: Gets the Book Spotlight kiosk ready to publish on GitHub Pages and walks Brad through publishing it. Only run when Brad asks to deploy, publish or update the live kiosk.
disable-model-invocation: true
---

# Deploy to GitHub Pages

This folder is Brad's git clone, and he publishes from it with GitHub Desktop (see CLAUDE.md, "Working folder"). You may run read-only git commands such as `git status` and `git log origin/main..HEAD`. Do not commit, push or change git state yourself.

1. Confirm `tests.html` passes and `/?demo=1` has no console errors. If not, stop and report.
2. List, in plain language, what has changed since the last deploy. Use `git status --short` for changes not yet committed, and `git log origin/main..HEAD --oneline` for commits not yet pushed. Then list the changed files grouped by folder, with deletions called out clearly. Confirm that nothing under `Background Information/` appears, since `.gitignore` should keep it out.
3. Give Brad these steps:
   1. In GitHub Desktop, choose the `book-spotlight` repository (this folder: Desktop/claude code things/book-spotlight-spec). If GitHub Desktop still points at the old copy in Documents/GitHub, use **File, Add local repository** and pick this folder.
   2. Check the changed files look right, type a summary like `Deploy YYYY-MM-DD`, click **Commit to main**, then **Push origin**. If everything is already committed, just click **Push origin**.
4. GitHub Pages must be set to "Deploy from a branch", branch `main`, folder `/ (root)`. If it isn't, tell Brad where to change it (repo, Settings, Pages). Do not try to change repository settings yourself.
5. Tell Brad the live Kiosk link (`https://<username>.github.io/book-spotlight/`). Remind him that it can take a minute or two to update after he pushes, and that the kiosk may need a full reload (Ctrl + Shift + R) to pick up the new version.
