// Boot. Phase 0: the scaled stage, the ?grid=1 overlay and kiosk hardening.
// Later phases add the sheet, shelves, panel and timers here.

import { fitStage, renderGridOverlay } from './ui/stage.js';
import { STRINGS } from './strings.js';
import { SIGN_AREA } from './config.js';

const params = new URLSearchParams(window.location.search);
const flags = {
  demo: params.get('demo') === '1',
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
}

boot();
