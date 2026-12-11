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

const SVG_NS = 'http://www.w3.org/2000/svg';

function motifIcon(path) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('bm-icon');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
}

// A soft spotlight the moment a finger lands, not only on hover (SPEC 7.3).
function pressable(el) {
  const on = () => el.classList.add('is-pressed');
  const off = () => el.classList.remove('is-pressed');
  el.addEventListener('pointerdown', on);
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(type, off);
}

const PALETTE_ICON = 'M12 3.5c-4.9 0-8.5 3.6-8.5 8.1 0 4.6 3.7 8.9 8 8.9 1.4 0 2-.8 2-1.8 0-1.3-1.3-1.8-1.3-3 0-1 .8-1.7 1.9-1.7h2.3c2.4 0 4.1-1.7 4.1-4.1 0-3.6-3.8-6.4-8.5-6.4zM7.6 12.3a.4.4 0 1 0 0-.1zM9.6 8.2a.4.4 0 1 0 0-.1zM14.2 7.6a.4.4 0 1 0 0-.1zM17 10.9a.4.4 0 1 0 0-.1z';

const NEXT_ICON = 'M4 12h14M13 6.5l5.5 5.5-5.5 5.5';
const BACK_ICON = 'M20 12H6M11 6.5L5.5 12l5.5 5.5';

/**
 * Bottom bar (SPEC 7.3). tabs: ['Spotlight', ...this page's genres]. sceneForTab gives each tab's
 * colour and motif. Rebuilds only when the tabs or the page change; otherwise just moves the
 * highlight. paging: null on one page, else { page, count, size, onNext } (Phase 9): the genres are
 * followed by a Next page bookmark with one dot per page. Bookmarks are the same width on every
 * page; a short last page is centred, with the empty space split between the two ends (Brad 2026-12-10).
 */
// A short page leaves room for `missing` bookmarks. Two spacers take that room, half at each end,
// so the row is centred and every bookmark keeps its width. A bookmark is flex 1 with a 12 px gap
// after it, so each spacer grows missing / 2 and adds (12 x missing - 24) / 2 px (its own two gaps
// are already there).
const BAR_GAP = 12;
function shortPageSpacers(missing) {
  if (missing <= 0) return null;
  const extra = (BAR_GAP * missing - 2 * BAR_GAP) / 2;
  const spacer = () => {
    const s = document.createElement('span');
    s.className = 'bm-gap';
    s.setAttribute('aria-hidden', 'true');
    s.style.flex = `${missing / 2} 1 0`;
    s.style.marginRight = `${extra}px`;
    return s;
  };
  return [spacer(), spacer()];
}

export function renderBottomBar(bar, {
  tabs, current, sceneForTab, motifPath, onSelect, onSurprise, onArtBy = null, paging = null,
}) {
  const signature = `${tabs.join('|')}|${onArtBy ? 'art' : ''}|${paging ? `${paging.page}/${paging.count}` : ''}`;
  if (bar.dataset.tabs !== signature) {
    // A page turn fades the new genres in; any other rebuild just appears.
    const turned = paging && bar.dataset.page !== undefined && bar.dataset.page !== String(paging.page);
    bar.dataset.tabs = signature;
    if (paging) bar.dataset.page = String(paging.page);
    else delete bar.dataset.page;
    bar.replaceChildren();
    const spacers = paging ? shortPageSpacers(paging.size - (tabs.length - 1)) : null;
    if (spacers) bar.append(spacers[0]);
    for (const tab of tabs) {
      const scene = sceneForTab(tab);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bookmark';
      b.dataset.tab = tab;
      b.style.setProperty('--accent', scene.palette.accent);
      const label = document.createElement('span');
      label.className = 'bm-label';
      label.textContent = tab === 'Spotlight' ? STRINGS.shelf.spotlightTab : tab;
      const ribbon = document.createElement('span');
      ribbon.className = 'bm-ribbon';
      ribbon.append(motifIcon(motifPath(scene.motif)), label);
      b.append(ribbon);
      b.addEventListener('click', () => onSelect(tab));
      pressable(b);
      bar.append(b);
    }
    if (paging) {
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'bookmark next-page';
      // On the last page the button goes back to page 1, and says so, so students know which
      // way they are going. With two pages (14 genres at most) that is the previous page.
      const last = paging.page === paging.count - 1;
      const backText = paging.count === 2 ? STRINGS.shelf.previousPage : STRINGS.shelf.firstPage;
      next.classList.toggle('is-back', last);
      next.setAttribute('aria-label', (last ? STRINGS.shelf.backPageLabel : STRINGS.shelf.nextPageLabel)(paging.page + 1, paging.count));
      const label = document.createElement('span');
      label.className = 'bm-label';
      label.textContent = last ? backText : STRINGS.shelf.nextPage;
      const dots = document.createElement('span');
      dots.className = 'bm-dots';
      dots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < paging.count; i += 1) {
        const dot = document.createElement('span');
        dot.className = i === paging.page ? 'bm-dot is-current' : 'bm-dot';
        dots.append(dot);
      }
      const ribbon = document.createElement('span');
      ribbon.className = 'bm-ribbon';
      ribbon.append(motifIcon(last ? BACK_ICON : NEXT_ICON), label, dots);
      next.append(ribbon);
      next.addEventListener('click', () => paging.onNext());
      pressable(next);
      bar.append(next);
    }
    const surprise = document.createElement('button');
    surprise.type = 'button';
    surprise.className = 'bookmark surprise-me';
    const label = document.createElement('span');
    label.className = 'bm-label';
    label.textContent = STRINGS.shelf.surpriseMe;
    const ribbon = document.createElement('span');
    ribbon.className = 'bm-ribbon';
    surprise.append(ribbon);
    ribbon.append(motifIcon('M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8zM5.5 15.5l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z'), label);
    surprise.addEventListener('click', () => onSurprise());
    pressable(surprise);
    bar.append(surprise);
    if (spacers) bar.append(spacers[1]);
    // Art by (7.3, 7.5): small and quiet, only when there are student credits.
    if (onArtBy) {
      const art = document.createElement('button');
      art.type = 'button';
      art.className = 'art-by';
      art.setAttribute('aria-label', STRINGS.credits.button);
      art.append(motifIcon(PALETTE_ICON));
      const small = document.createElement('span');
      small.textContent = STRINGS.credits.button;
      art.append(small);
      art.addEventListener('click', () => onArtBy());
      bar.append(art);
    }
    fitBookmarkLabels(bar);
    if (turned) {
      // Opacity only, so it is the same gentle fade with Reduced Motion on.
      for (const b of bar.querySelectorAll('.bookmark[data-tab]:not([data-tab="Spotlight"])')) {
        b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      }
    }
  }
  for (const b of bar.querySelectorAll('.bookmark[data-tab]')) {
    const selected = b.dataset.tab === current;
    b.classList.toggle('is-selected', selected);
    if (selected) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

// Bookmark labels: the CSS size, made smaller one pixel at a time only where a label would
// run past its ribbon or onto a third line (long names on narrow bookmarks). Sizes are in
// stage pixels (offsetWidth ignores the stage's scale), so they never change with the screen.
const LABEL_MAX_LINES = 2;
const LABEL_MIN_PX = 14;

export function fitBookmarkLabels(bar) {
  const labels = [...bar.querySelectorAll('.bm-label')];
  if (!labels.length) return;
  // Not laid out yet (bar hidden): try again on the next frame.
  if (!labels[0].offsetWidth) {
    requestAnimationFrame(() => { if (labels[0].isConnected) fitBookmarkLabels(bar); });
    return;
  }
  for (const label of labels) {
    label.style.fontSize = '';
    let size = parseFloat(getComputedStyle(label).fontSize);
    const lineHeight = parseFloat(getComputedStyle(label).lineHeight) / size;
    const tooBig = () => label.scrollWidth > label.clientWidth + 0.5
      || label.offsetHeight > size * lineHeight * LABEL_MAX_LINES + 1;
    while (tooBig() && size > LABEL_MIN_PX) {
      size -= 1;
      label.style.fontSize = `${size}px`;
    }
  }
}

/**
 * Puts one element in each of the nine fixed slots (SPEC 7.2). items[i] is an element or null.
 * Each element is told its slot rectangle, so the open book knows where to slide back to.
 */
export function renderGrid(grid, items) {
  const children = items.map((el, i) => {
    const slot = SLOTS[i];
    const cell = document.createElement('div');
    cell.className = 'slot';
    Object.assign(cell.style, {
      left: `${slot.x}px`, top: `${slot.y}px`, width: `${slot.width}px`, height: `${slot.height}px`,
    });
    if (el) {
      el.dataset.rect = JSON.stringify({ x: slot.x, y: slot.y, width: slot.width, height: slot.height });
      cell.append(el);
    }
    return cell;
  });
  grid.replaceChildren(...children);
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
