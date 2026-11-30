---
name: deploy-pages
description: Publishes the Book Spotlight kiosk to GitHub Pages. Only run when Brad asks to deploy, publish or update the live kiosk.
disable-model-invocation: true
---

# Deploy to GitHub Pages

1. Confirm `tests.html` passes and `/?demo=1` has no console errors. If not, stop and report.
2. Show Brad the list of changes since the last deploy (`git log` since the last tag starting with `deploy-`), in plain language, and ask him to confirm.
3. After he confirms: commit any remaining work, push to the `main` branch, and tag the commit `deploy-YYYY-MM-DD`.
4. GitHub Pages must be set to "Deploy from a branch", branch `main`, folder `/ (root)`. If it isn't, tell Brad exactly where to change it (repo, Settings, Pages); do not try to change repository settings yourself.
5. Wait a minute, then tell Brad the live Kiosk link (`https://<username>.github.io/<repo>/`) and remind him that the kiosk may need a refresh (Ctrl + Shift + R) to pick up the new version.
