// The fixed 1920 x 1080 stage, scaled to fit any screen (SPEC 7.1), and the ?grid=1 overlay.

import {
  STAGE, SLOTS, SIGN_AREA, BOTTOM_BAR, SURFACE, ROW_BOTTOMS_Y,
} from '../config.js';
import { STRINGS } from '../strings.js';

// Pure: how to scale and centre the stage inside a window, keeping 16:9.
export function computeStageTransform(viewWidth, viewHeight) {
  const scale = Math.min(viewWidth / STAGE.width, viewHeight / STAGE.height);
  return {
    scale,
    offsetX: (viewWidth - STAGE.width * scale) / 2,
    offsetY: (viewHeight - STAGE.height * scale) / 2,
  };
}

export function fitStage(stageEl) {
  const apply = () => {
    const { scale, offsetX, offsetY } = computeStageTransform(window.innerWidth, window.innerHeight);
    stageEl.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  };
  apply();
  window.addEventListener('resize', apply);
  return () => window.removeEventListener('resize', apply);
}

function box(className, rect, label) {
  const el = document.createElement('div');
  el.className = className;
  el.style.left = `${rect.x}px`;
  el.style.top = `${rect.y}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  if (label) {
    const tag = document.createElement('span');
    tag.textContent = label;
    el.append(tag);
  }
  return el;
}

// Draws the slots, sign area, bottom bar and the red stand lines so art can be lined up.
export function renderGridOverlay(stageEl) {
  const overlay = document.createElement('div');
  overlay.className = 'grid-overlay';
  overlay.setAttribute('aria-hidden', 'true');

  overlay.append(box('grid-sign', SIGN_AREA, STRINGS.grid.sign));
  overlay.append(box('grid-bar', BOTTOM_BAR, STRINGS.grid.bottomBar));

  const surfaceLeft = SURFACE.centreX - SURFACE.width / 2;
  ROW_BOTTOMS_Y.forEach((y) => {
    overlay.append(box('grid-stand', { x: surfaceLeft, y: y - 1, width: SURFACE.width, height: 2 },
      STRINGS.grid.standLine(y)));
  });

  SLOTS.forEach((slot) => {
    overlay.append(box('grid-slot', slot, STRINGS.grid.slot(slot.index + 1)));
  });

  stageEl.append(overlay);
  return overlay;
}
