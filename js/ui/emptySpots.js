// Empty spots (SPEC 8.10): the shared tent card, tinted per scene, with a saying.
// A tap folds it into a paper airplane, at most once per cooldown across the whole kiosk.

import { load, save } from '../storage.js';
import { STRINGS } from '../strings.js';
import { paperAirplane, wiggle, isReducedMotion } from './animations.js';

const CARD_URL = 'assets/scenes/shared/empty-spot.svg';

/**
 * What a tap should do. Pure, for tests.
 * lastAnim: ms timestamp of the last airplane anywhere on this kiosk (or null).
 */
export function emptySpotAction({ now, lastAnim, cooldownMin, reduced }) {
  if (reduced) return 'wiggle';
  if (lastAnim && now - lastAnim < cooldownMin * 60 * 1000) return 'wiggle';
  return 'fly';
}

// Longer sayings get a smaller size so up to 25 characters fit on the card's panel.
export function sayingSize(text) {
  const len = String(text).length;
  if (len <= 11) return 21;
  if (len <= 16) return 19;
  if (len <= 21) return 17;
  return 15;
}

// The card is inlined so its tinted shapes can use the scene colour. If it fails to load,
// a plain code-drawn card is used instead (ASSETS.md placeholders).
let cardMarkup = null;
// A student's tent card (credits.json, scene "shared") replaces Claude's. It can't be recoloured
// shape by shape, so the scene colour is laid over it in multiply mode, clipped to the drawing.
let studentCard = null;
export function setStudentEmptySpot(url) {
  studentCard = url;
}

export function preloadEmptySpot() {
  cardMarkup ??= fetch(CARD_URL)
    .then((r) => (r.ok ? r.text() : null))
    .then((text) => (text && text.includes('<svg') ? text : null))
    .catch(() => null);
  return cardMarkup;
}

const PLANE_SVG = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <path d="M4 38L116 6L46 50Z" fill="var(--spot-tint)"/><path d="M4 38L116 6L46 50Z" fill="#fff" opacity=".4"/>
  <path d="M46 50L116 6L58 74Z" fill="var(--spot-tint)"/><path d="M46 50L58 74L52 56Z" fill="#000" opacity=".22"/>
  <path d="M4 38L116 6L58 74L46 50Z" fill="none" stroke="var(--spot-line)" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

/**
 * Builds one empty spot. palette: the scene palette (spot tint, plankEdge for outlines).
 * getCooldownMin: () => settings.emptySpotCooldownMin, read at tap time.
 */
export async function renderEmptySpot({ saying, palette, col, getCooldownMin }) {
  const markup = await preloadEmptySpot();
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'slot-item empty-spot';
  el.setAttribute('aria-label', STRINGS.shelf.emptySpotLabel(saying));
  el.style.setProperty('--spot-tint', palette.spot);
  el.style.setProperty('--spot-line', palette.plankEdge);

  const card = document.createElement('div');
  if (studentCard) {
    card.className = 'spot-card spot-student';
    const img = document.createElement('img');
    img.src = studentCard;
    img.alt = '';
    img.draggable = false;
    const tint = document.createElement('div');
    tint.className = 'spot-tint';
    tint.style.setProperty('--card-url', `url("${studentCard}")`);
    card.append(img, tint);
  } else {
    card.className = markup ? 'spot-card' : 'spot-card spot-placeholder';
    if (markup) card.innerHTML = markup;
  }
  const text = document.createElement('div');
  text.className = 'spot-saying';
  text.style.fontSize = `${sayingSize(saying)}px`;
  text.textContent = saying;
  card.append(text);
  el.append(card);

  let busy = false;
  el.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    const now = Date.now();
    const action = emptySpotAction({
      now, lastAnim: load('emptySpotLastAnim'), cooldownMin: getCooldownMin(), reduced: isReducedMotion(),
    });
    try {
      if (action === 'fly') {
        save('emptySpotLastAnim', now);
        const plane = document.createElement('div');
        plane.className = 'spot-plane';
        plane.innerHTML = PLANE_SVG;
        el.append(plane);
        // Fly towards the open side of the stage.
        await paperAirplane(card, plane, col === 2 ? -1 : 1);
        plane.remove();
      } else {
        await wiggle(card);
      }
    } finally {
      busy = false;
    }
  });
  return el;
}
