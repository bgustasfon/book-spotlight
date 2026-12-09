// Art by (SPEC 7.5): student artists, grouped by scene, read from assets/credits.json.
// Claude's art is not credited. Missing or broken credits hide the button with a console warning.

import { STRINGS } from '../strings.js';
import { SCENES } from '../themes.js';
import { isReducedMotion } from './animations.js';

const CREDITS_URL = 'assets/credits.json';

/** Keeps only well-formed entries. Returns [] for anything that isn't a list. */
export function cleanCredits(data) {
  if (!Array.isArray(data)) return [];
  const text = (v) => (typeof v === 'string' ? v.trim() : '');
  return data
    .map((c) => ({ name: text(c?.name), piece: text(c?.piece), scene: text(c?.scene), file: text(c?.file) }))
    .filter((c) => c.name && c.piece && c.scene)
    // "file" is the student's art file in that scene's folder, e.g. "sign.png". Only plain names.
    .map((c) => (/^[a-z0-9-]+\.(webp|png|jpg)$/.test(c.file) ? c : { ...c, file: '' }));
}

const touchTheme = (id) => SCENES.find((s) => s.touchFolder === id.replace(/^touches-/, ''))?.theme;

function groupName(id) {
  if (id === 'no-theme') return STRINGS.credits.spotlight;
  if (id === 'shared') return STRINGS.credits.shared;
  if (id.startsWith('touches-')) return STRINGS.credits.touches(touchTheme(id) ?? id.slice(8));
  const scene = SCENES.find((s) => s.id === id);
  if (scene?.kind === 'room') return STRINGS.credits.room(scene.tab);
  if (scene?.kind === 'season') return STRINGS.credits.season(scene.theme);
  return id;
}

/**
 * Groups credits in a friendly order (7.5): Spotlight page, genre rooms in Tab Order, empty spots,
 * seasonal decorations, seasonal scenes. A piece with several artists lists every name.
 * Returns [{ id, title, lines: [text] }].
 */
export function groupCredits(credits, tabOrder = []) {
  const rank = (id) => {
    if (id === 'no-theme') return [0, 0];
    const room = SCENES.find((s) => s.id === id && s.kind === 'room');
    if (room) {
      const i = tabOrder.indexOf(room.tab);
      return [1, i === -1 ? 99 : i];
    }
    if (id === 'shared') return [2, 0];
    const order = SCENES.filter((s) => s.kind === 'season');
    if (id.startsWith('touches-')) return [3, order.findIndex((s) => `touches-${s.touchFolder}` === id)];
    if (id.startsWith('season-')) return [4, order.findIndex((s) => s.id === id)];
    return [5, 0];
  };
  const groups = new Map();
  for (const c of credits) {
    if (!groups.has(c.scene)) groups.set(c.scene, new Map());
    const pieces = groups.get(c.scene);
    if (!pieces.has(c.piece)) pieces.set(c.piece, []);
    const names = pieces.get(c.piece);
    if (!names.includes(c.name)) names.push(c.name);
  }
  const and = STRINGS.credits.and;
  const joinNames = (names) => (names.length < 3 ? names.join(` ${and} `) : `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`);
  return [...groups.keys()]
    .sort((a, b) => {
      const [ga, ia] = rank(a);
      const [gb, ib] = rank(b);
      return ga - gb || ia - ib || a.localeCompare(b);
    })
    .map((id) => ({
      id,
      title: groupName(id),
      lines: [...groups.get(id)].map(([piece, names]) => STRINGS.credits.line(joinNames(names), piece)),
    }));
}

export async function loadCredits() {
  try {
    const r = await fetch(CREDITS_URL, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const list = cleanCredits(await r.json());
    if (!list.length) console.warn('Art by is hidden: assets/credits.json has no entries yet.');
    return list;
  } catch (err) {
    console.warn('Art by is hidden: assets/credits.json could not be read.', err);
    return [];
  }
}

/** The full-screen Art by panel. */
export function createCreditsScreen({ stage, getTabOrder }) {
  let credits = [];
  let root = null;
  let scrollTimer = null;
  let lastTouch = 0;

  function close() {
    clearInterval(scrollTimer);
    scrollTimer = null;
    if (!root) return;
    const old = root;
    root = null;
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished
      .then(() => old.remove(), () => old.remove());
  }

  function open() {
    if (root || !credits.length) return;
    root = document.createElement('div');
    root.className = 'credits';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', STRINGS.credits.title);

    const card = document.createElement('div');
    card.className = 'credits-card';
    const title = document.createElement('h2');
    title.className = 'credits-title';
    title.textContent = STRINGS.credits.title;
    const intro = document.createElement('p');
    intro.className = 'credits-intro';
    intro.textContent = STRINGS.credits.intro;
    const list = document.createElement('div');
    list.className = 'credits-list';
    for (const g of groupCredits(credits, getTabOrder())) {
      const section = document.createElement('section');
      const h = document.createElement('h3');
      h.textContent = g.title;
      const ul = document.createElement('ul');
      for (const line of g.lines) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.append(li);
      }
      section.append(h, ul);
      list.append(section);
    }
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'credits-close';
    x.setAttribute('aria-label', STRINGS.credits.close);
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    x.addEventListener('click', close);
    card.append(title, intro, list);
    root.append(card, x);
    stage.append(root);
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });

    // Scrolls slowly on its own when nobody is touching it (not under Reduced Motion).
    lastTouch = Date.now();
    list.addEventListener('pointerdown', () => { lastTouch = Date.now(); });
    list.addEventListener('wheel', () => { lastTouch = Date.now(); }, { passive: true });
    let dir = 1;
    scrollTimer = setInterval(() => {
      if (isReducedMotion() || Date.now() - lastTouch < 4000) return;
      const max = list.scrollHeight - list.clientHeight;
      if (max <= 0) return;
      if (list.scrollTop >= max - 1) dir = -1;
      else if (list.scrollTop <= 0) dir = 1;
      list.scrollTop += dir;
    }, 40);
  }

  return {
    open,
    close,
    get isOpen() { return Boolean(root); },
    setCredits(list) { credits = list; },
  };
}
