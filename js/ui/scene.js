// Layered scenes (SPEC 9.5): background, extras, sign, surfaces, each its own art piece.
// For every piece: a student's .webp, .png or .jpg wins, then Claude's .svg, then a code
// placeholder (ASSETS.md). Pieces fall back one by one, so a scene can mix all three.
// Changing page crossfades the scenery; the books themselves never move (SPEC 7.2).

import { ROW_BOTTOMS_Y, SURFACE, SIGN_AREA } from '../config.js';
import { STRINGS } from '../strings.js';
import { done } from './animations.js';

export const STUDENT_FORMATS = ['webp', 'png', 'jpg'];
const ROOT = 'assets/scenes';
const TOUCH_ROOT = 'assets/touches';
const ROW_NAMES = ['top', 'middle', 'bottom'];
const PLANK_HEIGHT = 30;

// Student files the kiosk knows about, as "scene/file" (from the "file" field in credits.json).
// Knowing them up front means the kiosk never asks the server for files that aren't there.
let studentFiles = new Set();
let studentVersion = 0;
export function setStudentFiles(credits) {
  studentFiles = new Set(credits.filter((c) => c.file).map((c) => `${c.scene}/${c.file}`));
  studentVersion += 1;
}

const student = (folder, name) => {
  const ext = STUDENT_FORMATS.find((e) => studentFiles.has(`${folder}/${name}.${e}`));
  return ext ? `${ROOT}/${folder}/${name}.${ext}` : null;
};

/**
 * Where each piece comes from (9.5): a student's .webp, .png or .jpg, then Claude's .svg
 * (scenes with drawn: true), then null for a code placeholder. Pure apart from the student list.
 * Returns { background, sign, surfaces: [3], extras: [{...extra, url}] }.
 */
export function resolvePieces(scene) {
  const f = scene.id;
  const claude = (name) => (scene.drawn ? `${ROOT}/${f}/${name}.svg` : null);
  const piece = (name) => student(f, name) ?? claude(name);
  // Rows: a student's row file, then a student's shared "surface" file, then Claude's.
  const surfaces = ROW_NAMES.map((r) => student(f, `surface-${r}`) ?? student(f, 'surface')
    ?? claude(scene.surfaces === 'single' ? 'surface' : `surface-${r}`));
  const extras = scene.extras.map((x) => ({ ...x, url: piece(`extra-${x.name}`) })).filter((x) => x.url);
  return { background: piece('background'), sign: piece('sign'), surfaces, extras };
}

/**
 * A season's three genre room touches, top to bottom (9.3): a student's file (credits scene
 * "touches-<folder>"), then Claude's .svg once the season is drawn, then null (no decoration).
 */
export function resolveTouches(season) {
  const key = `touches-${season.touchFolder}`;
  return ROW_NAMES.map((r) => {
    const ext = STUDENT_FORMATS.find((e) => studentFiles.has(`${key}/${r}.${e}`));
    if (ext) return `${TOUCH_ROOT}/${season.touchFolder}/${r}.${ext}`;
    return season.drawn ? `${TOUCH_ROOT}/${season.touchFolder}/${r}.svg` : null;
  });
}

/** True if any piece of the scene has art (seasons have none until Phase 8). */
export function sceneHasArt(scene) {
  const p = resolvePieces(scene);
  return Boolean(p.background || p.sign || p.surfaces.some(Boolean));
}

// onFail: what to do if the file is missing or broken, so no broken-image icon ever shows.
const img = (cls, url, onFail = (el) => el.remove()) => {
  const el = document.createElement('img');
  el.className = cls;
  el.addEventListener('error', () => {
    console.warn(`Scene art did not load, using a placeholder: ${url}`);
    onFail(el);
  }, { once: true });
  el.src = url;
  el.alt = '';
  el.draggable = false;
  el.decoding = 'async';
  return el;
};

const plank = (p) => {
  const el = document.createElement('div');
  el.className = 'plank';
  el.style.height = `${PLANK_HEIGHT}px`;
  el.style.background = `linear-gradient(180deg, ${p.plank} 0%, ${p.plank} 45%, ${p.plankEdge} 100%)`;
  return el;
};

// behind: a rectangle of the background (scene px) that the moving art passes behind, like petals
// falling behind a poster frame. It is cut out of the clip box with a mask, keeping any fade.
const FADE_MASK = 'linear-gradient(180deg, transparent 0%, #000 18%, #000 78%, transparent 100%)';
export function behindMaskUrl(x) {
  const hx = x.behind.x - x.x;
  const hy = x.behind.y - x.y;
  const { width: hw, height: hh } = x.behind;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${x.width}' height='${x.height}'>`
    + `<path fill-rule='evenodd' d='M0 0H${x.width}V${x.height}H0Z M${hx} ${hy}h${hw}v${hh}h-${hw}Z'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
function behindMask(wrap, x) {
  const hole = behindMaskUrl(x);
  const image = x.fade ? `${FADE_MASK}, ${hole}` : hole;
  for (const prefix of ['', '-webkit-']) {
    wrap.style.setProperty(`${prefix}mask-image`, image);
    wrap.style.setProperty(`${prefix}mask-size`, '100% 100%');
    wrap.style.setProperty(`${prefix}mask-repeat`, 'no-repeat');
  }
  wrap.style.setProperty('mask-composite', 'intersect');
  wrap.style.setProperty('-webkit-mask-composite', 'source-in');
}

function buildLayer(scene, pieces, signEl, touches, nameplate = '') {
  const p = scene.palette;
  const layer = document.createElement('div');
  layer.className = 'scene';
  layer.dataset.scene = scene.id;

  const placeholderBackground = () => {
    layer.classList.add('scene-placeholder');
    layer.style.background = `radial-gradient(ellipse 70% 55% at 50% 40%, rgba(255,255,255,0.28), transparent 70%), linear-gradient(180deg, ${p.wallTop} 0%, ${p.wallBottom} 100%)`;
    const label = document.createElement('span');
    label.className = 'placeholder-label';
    label.textContent = STRINGS.placeholder(scene.kind === 'room' ? `${scene.name} room` : `${scene.name} page`);
    layer.append(label);
  };
  if (pieces.background) {
    layer.append(img('piece-background', pieces.background, (el) => { el.remove(); placeholderBackground(); }));
  } else {
    placeholderBackground();
  }

  const extra = (x) => {
    const el = img(`piece-extra motion-${x.motion}`, x.url);
    el.dataset.extra = x.name;
    const box = { left: `${x.x}px`, top: `${x.y}px`, width: `${x.width}px`, height: `${x.height}px` };
    if (!x.clip) return Object.assign(el.style, box), el;
    // clip: the moving art stays inside its box (rain inside the window frame).
    const wrap = document.createElement('div');
    wrap.className = x.fade ? 'piece-clip piece-fade' : 'piece-clip';
    Object.assign(wrap.style, box);
    if (x.behind) behindMask(wrap, x);
    Object.assign(el.style, { left: '0px', top: '0px', width: '100%', height: '100%' });
    wrap.append(el);
    return wrap;
  };
  for (const x of pieces.extras.filter((e) => !e.front)) layer.append(extra(x));

  if (pieces.sign) {
    const sign = img('piece-sign', pieces.sign, (el) => {
      el.remove();
      signEl?.classList.remove('has-art');
    });
    Object.assign(sign.style, {
      left: `${SIGN_AREA.x}px`, top: `${SIGN_AREA.y}px`, width: `${SIGN_AREA.width}px`, height: `${SIGN_AREA.height}px`,
    });
    layer.append(sign);
  }

  // Surfaces: 1000 px wide, centred, with the stand line on the row's book bottom.
  const left = SURFACE.centreX - SURFACE.width / 2;
  ROW_BOTTOMS_Y.forEach((y, row) => {
    const url = pieces.surfaces[row];
    const place = (el) => {
      el.dataset.row = ROW_NAMES[row];
      Object.assign(el.style, { left: `${left}px`, top: `${y}px`, width: `${SURFACE.width}px` });
      return el;
    };
    let el;
    if (url) {
      el = img('piece-surface', url, (bad) => bad.replaceWith(place(plank(p))));
      el.style.transform = `translateY(${-(scene.stand?.[row] ?? 0) * 100}%)`;
    } else {
      el = plank(p);
    }
    place(el);
    layer.append(el);
  });

  for (const x of pieces.extras.filter((e) => e.front)) layer.append(extra(x));

  // Author Spotlight (Phase 11): "Meet the Author" and the name from Settings, on the easel's board.
  if (scene.nameplate && nameplate) {
    const box = document.createElement('div');
    box.className = 'scene-nameplate';
    Object.assign(box.style, {
      left: `${scene.nameplate.x}px`, top: `${scene.nameplate.y}px`,
      width: `${scene.nameplate.width}px`, height: `${scene.nameplate.height}px`,
    });
    const head = document.createElement('span');
    head.className = 'np-head';
    head.textContent = STRINGS.scene.meetTheAuthor;
    const name = document.createElement('span');
    name.className = 'np-name';
    name.textContent = nameplate;
    box.append(head, name);
    layer.append(box);
    requestAnimationFrame(() => fitNameplate(name, scene.nameplate));
  }

  // Decorations: in front of the surfaces, behind the books (9.5 layer 5).
  for (const t of touches) {
    const el = img('piece-touch', t.url);
    el.dataset.row = ROW_NAMES[t.row];
    Object.assign(el.style, { left: `${t.x}px`, top: `${t.y}px`, width: `${t.size}px`, height: `${t.size}px` });
    layer.append(el);
  }
  return layer;
}

// The author's name shrinks until it fits under the heading, never below 26 px.
function fitNameplate(el, box) {
  let size = 52;
  el.style.fontSize = `${size}px`;
  while (size > 26 && (el.scrollWidth > box.width - 24 || el.offsetTop + el.offsetHeight > box.height - 12)) {
    size -= 2;
    el.style.fontSize = `${size}px`;
  }
}

// Fits the Banner Title inside the middle 80% of the sign (9.5).
export function fitSignText(textEl) {
  const maxW = SIGN_AREA.width * 0.8;
  const maxH = SIGN_AREA.height * 0.8;
  let size = 64;
  textEl.style.fontSize = `${size}px`;
  while (size > 24 && (textEl.scrollWidth > maxW || textEl.scrollHeight > maxH)) {
    size -= 2;
    textEl.style.fontSize = `${size}px`;
  }
}

/**
 * Shows a scene behind the books. host: the scene container. sign: the sign element.
 * touches: [{ row, x, y, size, url }] genre room decorations (9.3), or none.
 * The crossfade cleans up older layers when it ends.
 */
export async function showScene(host, sign, scene, touches = [], { nameplate = '' } = {}) {
  const id = `${scene.id}#${studentVersion}#${touches.map((t) => `${t.url}@${t.x}`).join(',')}#${scene.nameplate ? nameplate : ''}`;
  if (host.lastElementChild?.dataset.layer === id) return;
  const pieces = resolvePieces(scene);

  sign.style.setProperty('--sign-bg', scene.palette.sign);
  sign.style.setProperty('--sign-text', scene.palette.signText);
  sign.classList.toggle('has-art', Boolean(pieces.sign));

  const layer = buildLayer(scene, pieces, sign, touches, nameplate);
  layer.dataset.layer = id;
  host.append(layer);
  const clearOlder = () => {
    while (host.firstElementChild && host.firstElementChild !== layer) host.firstElementChild.remove();
  };
  // A crossfade is only a fade, so it stays under Reduced Motion (SPEC 13).
  if (host.children.length === 1) {
    clearOlder();
    return;
  }
  await done(layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' }));
  if (layer.isConnected) clearOlder();
}

/** Starts loading a scene's pieces early so the first tap on its tab is instant. */
const preloaded = new Set();
export function preloadScene(scene) {
  const p = resolvePieces(scene);
  for (const url of [p.background, p.sign, ...p.surfaces, ...p.extras.map((x) => x.url)]) {
    if (!url || preloaded.has(url)) continue;
    preloaded.add(url);
    const i = new Image();
    i.src = url;
  }
}
