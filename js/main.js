// Boot: the scaled stage, kiosk hardening, and the sheet connection.
// Later phases add shelves, the panel and timers here.

import { fitStage, renderGridOverlay } from './ui/stage.js';
import { STRINGS } from './strings.js';
import { SIGN_AREA } from './config.js';
import { load } from './storage.js';
import { createSheetSync, liveLoader, loadDemoTabs } from './sheet.js';

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo');
const flags = {
  // ?demo=1 is the normal sample data; ?demo=flags swaps in a Settings tab full of mistakes.
  demo: demo === '1' || demo === 'flags',
  demoSettings: demo === 'flags' ? 'settings-flags.csv' : 'settings.csv',
  grid: params.get('grid') === '1',
};

function hardenKiosk() {
  // Long-press menus, drag ghosts and text selection would confuse students (SPEC 14).
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('selectstart', (e) => e.preventDefault());
  // Safari and some touch drivers ignore touch-action for pinch, so block gesture events too.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

function applySheet(data) {
  document.getElementById('sign-text').textContent = data.settings.bannerTitle;
}

function connectSheet() {
  const key = load('sheetKey');
  let loader = null;
  if (flags.demo) loader = () => loadDemoTabs({ settingsFile: flags.demoSettings });
  else if (key) loader = liveLoader(key);
  // No sheet yet: Phase 2 shows the "getting ready" message (SPEC 5.3).
  if (!loader) return null;

  const sync = createSheetSync({
    load: loader,
    onUpdate: applySheet,
    // Students never see sync errors; the panel's Setup page shows them (SPEC 5.2).
    onError: (err) => console.warn('Sheet sync failed; keeping the last data.', err),
  });
  sync.start();
  return sync;
}

function boot() {
  hardenKiosk();

  const stage = document.getElementById('stage');
  fitStage(stage);

  const sign = document.getElementById('sign');
  Object.assign(sign.style, {
    left: `${SIGN_AREA.x}px`,
    top: `${SIGN_AREA.y}px`,
    width: `${SIGN_AREA.width}px`,
    height: `${SIGN_AREA.height}px`,
  });
  document.getElementById('sign-text').textContent = STRINGS.defaultBannerTitle;

  if (flags.demo) {
    const badge = document.getElementById('demo-badge');
    badge.textContent = STRINGS.demoBadge;
    badge.hidden = false;
  }

  if (flags.grid) renderGridOverlay(stage);

  // Exposed for the debug page and for checking state from the browser console.
  window.bookSpotlight = { sync: connectSheet() };
}

boot();
