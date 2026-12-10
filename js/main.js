// Boot and routing: the scaled stage, kiosk hardening, the sheet connection, book lookups,
// shelves and their rotation, the open book, the teacher panel and the idle timers. Phase 6 adds scenes.

import { fitStage, renderGridOverlay, renderBottomBar, renderGrid } from './ui/stage.js';
import { STRINGS } from './strings.js';
import { SIGN_AREA, SLOTS } from './config.js';
import { load, save, remove } from './storage.js';
import { createSheetSync, liveLoader, loadDemoTabs, extractKey } from './sheet.js';
import { defaultSettings } from './settings.js';
import {
  SPOTLIGHT, buildPools, visibleTabs, sayingsFor, barPages, pageOf,
} from './shelf.js';
import {
  composeSpotlight, composeGenre, surpriseFor, canRefresh, refreshDue, refreshCount, planRefresh,
  ribbonFor, recommend,
} from './rotation.js';
import {
  sceneForTab as sceneFor, sceneForTheme, motifPath, resolveTheme, parsePreviewDate, NO_THEME, SCENES,
  touchSeason, pickTouchGaps, touchBoxes,
} from './themes.js';
import {
  showScene, sceneHasArt, preloadScene, fitSignText, setStudentFiles, resolveTouches,
} from './ui/scene.js';
import { loadCredits, createCreditsScreen } from './ui/credits.js';
import { createSound } from './sound.js';
import { bookCover } from './ui/covers.js';
import { renderEmptySpot, preloadEmptySpot, setStudentEmptySpot } from './ui/emptySpots.js';
import { createBookView, TEXT_SCALE } from './ui/openBook.js';
import {
  setReducedMotion, isReducedMotion, arrive, leave, sweep, wiggle, ARRIVALS,
} from './ui/animations.js';
import { createIdleTimer, minutes } from './idle.js';
import { createLookups, fetchJson, imageSize } from './lookup.js';
import { createApprovalStore } from './summaries.js';
import { buildCatalog, isCandidate } from './catalog.js';
import { toCards } from './flags.js';
import { createPanel } from './ui/panel.js';
import { checkConnections, browserFetchRaw } from './connections.js';
import {
  readSwitches, togglePause, pruneSeen, recordFirstSeen, clearNewRibbons,
} from './panelState.js';

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo');
const flags = {
  // ?demo=1 is the normal sample data; ?demo=flags swaps in a Settings tab full of mistakes.
  demo: demo === '1' || demo === 'flags',
  demoSettings: demo === 'flags' ? 'settings-flags.csv' : 'settings.csv',
  grid: params.get('grid') === '1',
  scene: params.get('scene'), // ?scene=<id> previews one scene on every page (9.5)
  date: parsePreviewDate(params.get('date')), // ?date=YYYY-MM-DD previews a day's theme (9.2)
};

// Themes (9.2): resolved on every sync and at midnight. A seasonal scene only replaces
// No Theme once its folder has art (9.1, Phase 8).
const themeState = { theme: null, day: '', seasonArt: new Map() };
const themeDate = () => flags.date ?? new Date();
const sceneForTab = (tab) => sceneFor(tab, {
  theme: themeState.theme, preview: flags.scene, seasonHasArt: (id) => themeState.seasonArt.get(id) === true,
});
// Genre room touches (9.3): each room's random gaps are picked once per theme and kept for the session.
const touchGaps = new Map();
function touchesFor(tab, scene) {
  const season = touchSeason({ scene, theme: themeState.theme, seasonalTouches: settings().seasonalTouches });
  if (!season) return [];
  const urls = resolveTouches(season);
  const key = `${season.id}|${tab}`;
  if (!touchGaps.has(key)) touchGaps.set(key, pickTouchGaps());
  return touchBoxes(touchGaps.get(key)).map((box, row) => ({ ...box, url: urls[row] })).filter((t) => t.url);
}
let credits = [];
let creditsScreen;

const $ = (id) => document.getElementById(id);
const el = {};

const state = {
  data: null,
  catalog: null, // visible books with their looked-up details, plus cover and summary cards
  pools: null,
  byKey: new Map(),
  tabs: [SPOTLIGHT],
  current: SPOTLIGHT,
  shelves: new Map(), // shelf name -> 9 slots (book key or null), kept while the app runs
  renderToken: 0,
  rendered: '',
};

const settings = () => state.data?.settings ?? defaultSettings();
let bookView;
let idleReset;
let autoClose;
let recomputeTimer = null;
let sync = null;
let panel;

// Kiosk-only state the panel changes (SPEC 11.3, 12). Sheet syncs never touch these.
const kiosk = {
  switches: readSwitches(load('switches')),
  pauseUntil: load('pauseUntil', 0),
  seen: new Set(load('seenCards', []) ?? []),
};

// Rotation (SPEC 8.4 to 8.8, 8.11). Times are kept so a reload carries on where it left off.
const rot = {
  surprise: load('surprise', null), // { period, key, slot }
  lastShown: load('lastShown', {}) ?? {},
  firstSeen: load('firstSeen', null),
  lastRefreshAt: Date.now(),
  openKey: null,
  lastClosedKey: null,
  lastClosedAt: 0,
  nextWiggleAt: Date.now() + 30 * 1000,
  refreshing: false,
  sweeping: false,
  lastShownSavedAt: 0,
};
const paused = () => Date.now() < kiosk.pauseUntil;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const approvals = createApprovalStore({ load, save });
const sound = createSound({ getSwitches: () => kiosk.switches });
const lookups = createLookups({
  cache: { load: () => load('lookupCache', {}), save: (v) => save('lookupCache', v) },
  fetchJson,
  imageSize,
  getSources: () => ({ sources: settings().sources, googleKey: settings().googleBooksKey }),
  // Lookups finish one by one; gather them up so the shelf redraws at most every half second.
  onResult: () => {
    if (recomputeTimer) return;
    recomputeTimer = setTimeout(() => { recomputeTimer = null; recompute(); }, 500);
  },
});

function hardenKiosk() {
  // Long-press menus, drag ghosts and text selection would confuse students (SPEC 14).
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('selectstart', (e) => e.preventDefault());
  // Safari and some touch drivers ignore touch-action for pinch, so block gesture events too.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

// The surprise pick, if it is still a visible Shelf Only book.
const activeSurprise = () => (rot.surprise?.key && state.byKey.has(rot.surprise.key) ? rot.surprise : null);

function composeShelf(shelf, previous, drop = []) {
  const common = { previous, lastShown: rot.lastShown, now: Date.now() };
  if (shelf === SPOTLIGHT) return composeSpotlight({ ...common, pools: state.pools, surprise: activeSurprise(), drop });
  return composeGenre({ ...common, books: state.pools.G.get(shelf) ?? [] });
}

function slotsFor(shelf) {
  if (!state.shelves.has(shelf)) state.shelves.set(shelf, composeShelf(shelf, null));
  return state.shelves.get(shelf);
}

// Rolls a new surprise pick when a period starts (8.4). Returns the key that just stopped being the pick.
function updateSurprise() {
  if (!state.pools) return { changed: false, oldKey: null };
  const s = settings();
  const prev = rot.surprise;
  const next = surpriseFor(prev, {
    enabled: s.surprisePicks, everyMin: s.surpriseEveryMin, chance: s.surpriseChance, O: state.pools.O,
    paused: paused(), lastShown: rot.lastShown, now: Date.now(),
  });
  if (JSON.stringify(prev) === JSON.stringify(next)) return { changed: false, oldKey: null };
  rot.surprise = next;
  save('surprise', next);
  return { changed: true, oldKey: prev?.key && prev.key !== next?.key ? prev.key : null };
}

function ribbonOf(key) {
  return ribbonFor(key, {
    surpriseKey: activeSurprise()?.key, firstSeen: rot.firstSeen, newRibbonDays: settings().newRibbonDays, now: Date.now(),
  });
}

const RIBBON_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/></svg>';

function bookElement(book) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'slot-item book';
  b.dataset.key = book.key;
  b.setAttribute('aria-label', STRINGS.shelf.openBookLabel(book.title, book.author));
  b.append(bookCover(book));
  const ribbon = ribbonOf(book.key);
  if (ribbon) {
    const r = document.createElement('span');
    r.className = `book-ribbon is-${ribbon}`;
    r.innerHTML = ribbon === 'surprise' ? RIBBON_STAR : '';
    r.append(ribbon === 'surprise' ? STRINGS.shelf.surpriseRibbon : STRINGS.shelf.newRibbon);
    b.append(r);
  }
  b.dataset.sig = bookSig(book);
  if (bookView.openKey === book.key) b.classList.add('is-lifted');
  b.addEventListener('click', () => openBook(book, b));
  return b;
}

const slotElement = (key) => el.grid.querySelector(`.book[data-key="${CSS.escape(key)}"]`);

// Everything a student sees on a shelf book; an unchanged book keeps its element (no image reload).
const bookSig = (b) => JSON.stringify([b.title, b.author, b.rating, b.summary, b.cover, b.pages, b.year, ribbonOf(b.key)]);

function openBook(book, from) {
  if (bookView.state !== 'closed' || rot.sweeping) return;
  const rect = from?.dataset.rect ? JSON.parse(from.dataset.rect) : null;
  bookView.open(book, rect);
}

// Draws the current shelf. Skips the work if nothing a student would see has changed,
// so a sheet sync every 5 minutes never interrupts a tap or an animation.
// arrive: [{ slot, kind }] books that should play an arrival animation (8.4, 8.5).
async function renderShelf({ arrive: arrivals = [] } = {}) {
  if (!state.pools) return;
  const shelf = state.current;
  const scene = sceneForTab(shelf);
  const s = settings();
  showScene(el.scene, el.sign, scene, touchesFor(shelf, scene));
  renderBar(shelf);

  const slots = slotsFor(shelf);
  const sayings = sayingsFor(slots.filter((k) => !k).length, {
    custom: s.sayings, mode: s.sayingsMode, shelf, defaults: STRINGS.sayings,
  });
  const signature = JSON.stringify([shelf, slots.map((k) => {
    const b = k && state.byKey.get(k);
    return b ? bookSig(b) : null;
  }), sayings]);
  if (signature === state.rendered && !arrivals.length) return;

  // Book elements already on screen with nothing changed are moved, not rebuilt.
  const existing = new Map([...el.grid.querySelectorAll('.book')].map((b) => [b.dataset.key, b]));
  const arriving = new Set(arrivals.map((a) => a.slot));
  const token = ++state.renderToken;
  let next = 0;
  const items = await Promise.all(slots.map((key, i) => {
    if (!key) {
      return renderEmptySpot({
        saying: sayings[next++], palette: scene.palette, col: i % 3, getCooldownMin: () => settings().emptySpotCooldownMin,
      });
    }
    const book = state.byKey.get(key);
    const old = existing.get(key);
    return old && !arriving.has(i) && old.dataset.sig === bookSig(book) ? old : bookElement(book);
  }));
  // A newer render (a fast second tab tap) wins.
  if (token !== state.renderToken) return;
  renderGrid(el.grid, items);
  state.rendered = signature;
  markShown();
  await Promise.all(arrivals.map(({ slot, kind }) => {
    const item = items[slot];
    if (!item?.classList.contains('book')) return null;
    let beam = null;
    if (kind === 'drop' && !isReducedMotion()) {
      const r = SLOTS[slot];
      beam = document.createElement('div');
      beam.className = 'drop-beam';
      Object.assign(beam.style, { left: `${r.x}px`, top: '150px', height: `${r.y + r.height - 150}px` });
      el.grid.append(beam);
    }
    const dir = SLOTS[slot].col === 0 ? -1 : SLOTS[slot].col === 2 ? 1 : pick([-1, 1]);
    return arrive(item, kind, { beam, dir });
  }));
}

// Fairness (8.6): books on the screen now were "shown" now.
function markShown() {
  const now = Date.now();
  for (const key of slotsFor(state.current)) if (key) rot.lastShown[key] = now;
  if (now - rot.lastShownSavedAt > 30 * 1000) {
    rot.lastShownSavedAt = now;
    save('lastShown', rot.lastShown);
  }
}

function selectTab(tab) {
  if (bookView.state !== 'closed' || rot.sweeping || tab === state.current) return;
  state.current = tab;
  renderShelf();
}

// Surprise Me (8.8): a spotlight sweeps across the shelf, lands on a random book and opens it.
async function surpriseMe() {
  if (bookView.state !== 'closed' || rot.sweeping || panel.isOpen) return;
  const shelf = state.current;
  const slots = slotsFor(shelf);
  const filled = slots.map((k, i) => (k ? i : null)).filter((i) => i !== null);
  if (!filled.length) return;
  const target = pick(filled);
  const key = slots[target];

  if (!isReducedMotion()) {
    rot.sweeping = true;
    const light = document.createElement('div');
    light.className = 'sweep-light';
    el.grid.append(light);
    // Glide over a few other slots first, then settle on the chosen book.
    const others = SLOTS.map((r) => r.index).filter((i) => i !== target).sort(() => Math.random() - 0.5).slice(0, 3);
    await sweep(light, [...others, target].map((i) => SLOTS[i]));
    await wait(260);
    rot.sweeping = false;
    light.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 300, fill: 'forwards' }).finished.then(() => light.remove(), () => light.remove());
  }
  if (state.current !== shelf || !state.byKey.has(key)) return;
  openBook(state.byKey.get(key), slotElement(key));
}

// Shelf Refresh (8.5): every shelf seen so far may swap some books. The one on screen animates.
async function shelfRefresh() {
  const s = settings();
  const now = Date.now();
  rot.lastRefreshAt = now;
  const surpriseKey = activeSurprise()?.key ?? null;
  for (const [shelf, slots] of [...state.shelves]) {
    const sk = shelf === SPOTLIGHT ? surpriseKey : null;
    if (!canRefresh(shelf, { pools: state.pools, slots, surpriseKey: sk })) continue;
    const swaps = planRefresh(shelf, {
      slots, pools: state.pools, count: refreshCount(s.booksRefreshed, s.refreshCount), surpriseKey: sk,
      lastClosedKey: rot.lastClosedKey, lastShown: rot.lastShown, now,
    });
    if (!swaps.length) continue;
    if (shelf === state.current) await animateSwaps(shelf, swaps, s.refreshStyle);
    else applySwaps(shelf, swaps); // shelves not on screen change silently
  }
}

function applySwaps(shelf, swaps) {
  const next = state.shelves.get(shelf).slice();
  for (const w of swaps) next[w.slot] = w.key;
  state.shelves.set(shelf, next);
}

async function animateSwaps(shelf, swaps, style) {
  rot.refreshing = true;
  const groups = style === 'All at once' ? [swaps] : swaps.map((w) => [w]);
  for (let g = 0; g < groups.length; g += 1) {
    const group = groups[g];
    // A student started using the kiosk: finish the rest at once, without animation.
    if (state.current !== shelf || bookView.state !== 'closed' || panel.isOpen || rot.sweeping) {
      applySwaps(shelf, groups.slice(g).flat());
      if (state.current === shelf) await renderShelf();
      break;
    }
    await Promise.all(group.map((w) => {
      const item = el.grid.children[w.slot]?.firstElementChild;
      return item ? leave(item) : null;
    }));
    applySwaps(shelf, group);
    await renderShelf({ arrive: group.map((w) => ({ slot: w.slot, kind: pick(ARRIVALS) })) });
    if (g < groups.length - 1) await wait(1600);
  }
  rot.refreshing = false;
}

// One tick a second: surprise periods, Shelf Refresh, the idle wiggle and fairness times.
function tick() {
  if (!state.pools) return;
  const now = Date.now();
  const busy = bookView.state !== 'closed' || panel.isOpen || creditsScreen.isOpen;

  const { changed, oldKey } = updateSurprise();
  if (changed && state.shelves.has(SPOTLIGHT)) {
    const before = state.shelves.get(SPOTLIGHT);
    const after = composeShelf(SPOTLIGHT, before, oldKey ? [oldKey] : []);
    state.shelves.set(SPOTLIGHT, after);
    if (state.current === SPOTLIGHT) {
      const sp = activeSurprise();
      const s = settings();
      const animate = sp && !busy && !rot.refreshing && !rot.sweeping;
      const kind = s.surpriseAnimations ? pick(ARRIVALS) : 'fade';
      renderShelf(animate ? { arrive: [{ slot: sp.slot, kind }] } : {});
    }
  }

  if (!rot.refreshing && !rot.sweeping && refreshDue({
    now, lastRefreshAt: rot.lastRefreshAt, everyMin: settings().refreshEveryMin, bookOpen: bookView.state !== 'closed',
    panelOpen: panel.isOpen || creditsScreen.isOpen, pauseUntil: kiosk.pauseUntil, lastClosedAt: rot.lastClosedAt,
  })) shelfRefresh();

  // Idle wiggle (8.8): after 30 seconds without input, a random book wiggles every 20 to 40 seconds.
  if (now >= rot.nextWiggleAt) {
    rot.nextWiggleAt = now + 20000 + Math.random() * 20000;
    const books = [...el.grid.querySelectorAll('.book:not(.is-lifted)')];
    if (books.length && !busy && !rot.refreshing && !rot.sweeping && !isReducedMotion()) wiggle(pick(books));
  }

  if (now % 60000 < 1000) markShown();
  // A new day may start or end a theme (9.2).
  if (themeDate().toDateString() !== themeState.day) updateTheme();
}

async function resetToSpotlight() {
  // Idle Reset and Auto-Close share a default of 2 minutes, so this often fires while a book
  // is still sliding shut. Wait for the view to settle, then finish the reset.
  for (let tries = 0; tries < 20 && ['opening', 'closing', 'swapping'].includes(bookView.state); tries += 1) {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (bookView.state === 'open') await bookView.close();
  panel.close(); // closing also re-locks the panel (SPEC 8.8)
  creditsScreen?.close();
  if (bookView.state === 'closed' && state.current !== SPOTLIGHT) selectTab(SPOTLIGHT);
  // Idle Reset also brings the bar back to its first page.
  if (bookView.state === 'closed' && barState.page !== 0) {
    barState.page = 0;
    renderBar();
  }
}

// Paged bar (Phase 9). Turning the page never changes the shelf. When the pages themselves
// change (a sheet sync adds or removes a genre), the bar jumps to the page holding the shelf.
const barState = { page: 0, signature: '' };

function renderBar(current = state.current) {
  const pages = barPages(state.tabs.filter((t) => t !== SPOTLIGHT));
  const signature = pages.map((p) => p.join('|')).join('/');
  if (signature !== barState.signature) {
    barState.signature = signature;
    const holding = pageOf(pages, current);
    barState.page = holding >= 0 ? holding : Math.min(barState.page, pages.length - 1);
  }
  renderBottomBar(el.bar, {
    tabs: [SPOTLIGHT, ...pages[barState.page]], current, sceneForTab, motifPath, onSelect: selectTab, onSurprise: surpriseMe,
    onArtBy: credits.length ? () => creditsScreen.open() : null,
    paging: pages.length > 1
      // Pages are balanced (15 tabs make 5 + 5 + 5), so size the slots to the fullest page, not the
      // 7-tab maximum; otherwise empty slots push the tabs left of centre.
      ? { page: barState.page, count: pages.length, size: Math.max(...pages.map((p) => p.length)), onNext: () => turnBarPage(pages.length) }
      : null,
  });
}

function turnBarPage(count) {
  if (rot.sweeping) return;
  barState.page = (barState.page + 1) % count;
  renderBar();
}

// Works out today's theme; if it changed, the Spotlight page crossfades to its scene.
function updateTheme() {
  const s = settings();
  themeState.day = themeDate().toDateString();
  const theme = state.data ? resolveTheme(s, state.data.themes, themeDate()) : null;
  const season = theme && sceneForTheme(theme);
  if (season) themeState.seasonArt.set(season.id, sceneHasArt(season));
  if (theme === themeState.theme) return;
  themeState.theme = theme;
  redrawScene();
}

function redrawScene() {
  const scene = sceneForTab(state.current);
  showScene(el.scene, el.sign, scene, touchesFor(state.current, scene));
  if (scene.id !== NO_THEME.id) preloadScene(scene);
}

function setBannerTitle(text) {
  el.signText.textContent = text;
  fitSignText(el.signText);
}

function showNotReady(show) {
  el.notReady.hidden = !show;
  if (show) showScene(el.scene, el.sign, sceneForTab(SPOTLIGHT));
}

// Works out which books students may see (summary approved or typed, SPEC 4.3) and refills
// the shelves. Runs after every sync, lookup and approval.
function recompute() {
  const { data } = state;
  if (!data) return;
  const s = data.settings;
  state.catalog = buildCatalog(data.books, {
    getInfo: lookups.get, linkStatus: lookups.linkStatus, store: approvals,
  });
  const books = state.catalog.visible;
  state.pools = buildPools(books);
  state.byKey = new Map(books.map((b) => [b.key, b]));
  // Shelves already seen keep their books in place; only removed books leave gaps.
  const { oldKey } = updateSurprise();
  for (const [shelf, slots] of state.shelves) state.shelves.set(shelf, composeShelf(shelf, slots, oldKey ? [oldKey] : []));
  state.tabs = visibleTabs(s.tabOrder, state.pools);
  if (!state.tabs.includes(state.current) && bookView.state === 'closed') state.current = SPOTLIGHT;
  // Problems that went away lose their "seen" mark, so if they come back they show "!" again.
  const pruned = pruneSeen(kiosk.seen, allCards(), state.catalog.review);
  if (pruned.size !== kiosk.seen.size) {
    kiosk.seen = pruned;
    save('seenCards', [...pruned]);
  }
  renderShelf();
  panel?.update();
}

// Every Things to Check card: lookup cards (covers, summaries) first, then the sheet's.
function allCards() {
  if (!state.data) return [];
  return [...toCards(state.catalog?.issues ?? []), ...state.data.cards];
}

function applySheet(data) {
  state.data = data;
  const s = data.settings;
  setReducedMotion(s.reducedMotion);
  setBannerTitle(s.bannerTitle);
  updateTheme();
  // Cached books need no lookup; new or renamed ones are looked up a few at a time.
  lookups.request(data.books.filter(isCandidate), new Set(data.entries.map((e) => e.key)));
  // First-seen times, for the New ribbon (8.11).
  rot.firstSeen = recordFirstSeen(rot.firstSeen, data.books.map((b) => b.key));
  // Fairness times only matter for books still in the sheet.
  const inSheet = new Set(data.books.map((b) => b.key));
  for (const key of Object.keys(rot.lastShown)) if (!inSheet.has(key)) delete rot.lastShown[key];
  save('firstSeen', rot.firstSeen);
  showNotReady(false);
  recompute();
}

function connectSheet() {
  sync?.stop();
  sync = null;
  const key = load('sheetKey');
  let loader = null;
  if (flags.demo) loader = () => loadDemoTabs({ settingsFile: flags.demoSettings });
  else if (key) loader = liveLoader(key);
  if (!loader) {
    showNotReady(true);
    panel?.update();
    return null;
  }

  sync = createSheetSync({
    load: loader,
    onUpdate: applySheet,
    onError: (err) => {
      // Students never see sync errors; the panel's Setup page shows them (SPEC 5.2).
      console.warn('Sheet sync failed; keeping the last data.', err);
      if (!state.data) showNotReady(true);
      panel?.update();
    },
  });
  sync.start();
  return sync;
}

// Forget the current sheet's books and shelves (connecting a new sheet, or disconnecting).
function clearBooks() {
  bookView.close({ instant: true });
  Object.assign(state, { data: null, catalog: null, pools: null, byKey: new Map(), tabs: [SPOTLIGHT], current: SPOTLIGHT, rendered: '' });
  state.shelves.clear();
  el.grid.replaceChildren();
  renderBar(SPOTLIGHT);
  setBannerTitle(STRINGS.defaultBannerTitle);
  updateTheme();
}

// Panel actions (SPEC 11.3, 11.4).
const panelActions = {
  markSeen(ids) {
    for (const id of ids) kiosk.seen.add(id);
    save('seenCards', [...kiosk.seen]);
    queueMicrotask(() => panel.update());
  },
  approve(id) { approvals.approve(id); recompute(); },
  reject(id) { approvals.reject(id); recompute(); },
  async connect(link) {
    const result = extractKey(link);
    if (!result.ok) return { ok: false, message: result.reason === 'editLink' ? STRINGS.sheet.editLink : STRINGS.sheet.notALink };
    // Try the sheet before saving it, so a bad link never replaces a working one.
    const trial = createSheetSync({ load: liveLoader(result.key) });
    await trial.refreshNow();
    if (!trial.state.data) return { ok: false, message: STRINGS.sheet.connectionError };
    save('sheetKey', result.key);
    flags.demo = false;
    $('demo-badge').hidden = true;
    clearBooks();
    connectSheet();
    await sync.refreshNow();
    return { ok: true, count: state.data?.books.length ?? trial.state.data.books.length };
  },
  disconnect() {
    remove('sheetKey');
    flags.demo = false;
    $('demo-badge').hidden = true;
    sync?.stop();
    sync = null;
    clearBooks();
    showNotReady(true);
    panel.update();
  },
  refreshNow: () => sync?.refreshNow(),
  checkConnections: (onResult) => checkConnections({ fetchRaw: browserFetchRaw, imageSize, key: load('sheetKey'), googleKey: settings().googleBooksKey, onResult }),
  setSwitches(next) {
    const was = kiosk.switches;
    kiosk.switches = readSwitches(next);
    save('switches', kiosk.switches);
    // Turning Sound on, or moving the volume, plays the page flip so the level can be heard.
    if (kiosk.switches.sound && (!was.sound || was.volume !== kiosk.switches.volume)) {
      sound.warm();
      sound.play('open');
    }
    panel.update();
  },
  togglePause() {
    kiosk.pauseUntil = togglePause(kiosk.pauseUntil, settings().pauseLengthMin);
    save('pauseUntil', kiosk.pauseUntil);
  },
  clearRibbons() {
    rot.firstSeen = clearNewRibbons(rot.firstSeen, (state.data?.books ?? []).map((b) => b.key));
    save('firstSeen', rot.firstSeen);
    renderShelf();
  },
  onOpenChange(open) {
    // An open panel counts as activity for Idle Reset, but the book behind it shouldn't auto-close.
    if (open) autoClose.stop();
  },
};

function panelModel() {
  return {
    settings: settings(),
    cards: allCards(),
    review: state.catalog?.review ?? [],
    unrated: state.catalog?.unrated ?? [],
    seen: kiosk.seen,
    connected: !!state.data || !!sync,
    demo: flags.demo,
    sync: sync?.state ?? null,
    sheetKey: load('sheetKey'),
    switches: kiosk.switches,
    pauseUntil: kiosk.pauseUntil,
  };
}

function startTimers() {
  idleReset = createIdleTimer({ getMs: () => minutes(settings().idleResetMin), onIdle: resetToSpotlight });
  autoClose = createIdleTimer({ getMs: () => minutes(settings().openBookCloseMin), onIdle: () => bookView.close() });
  const activity = () => {
    idleReset.poke();
    // Taps in the teacher panel keep the kiosk awake but never restart the book's auto-close (Phase 4).
    if (bookView.state !== 'closed' && !panel?.isOpen) autoClose.poke();
    rot.nextWiggleAt = Date.now() + 30 * 1000;
  };
  for (const type of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(type, activity, { capture: true, passive: true });
  idleReset.poke();
  setInterval(tick, 1000);
}

function boot() {
  hardenKiosk();
  Object.assign(el, {
    stage: $('stage'), scene: $('scene'), sign: $('sign'), signText: $('sign-text'),
    grid: $('grid'), bar: $('bar'), notReady: $('not-ready'),
  });
  fitStage(el.stage);

  Object.assign(el.sign.style, {
    left: `${SIGN_AREA.x}px`,
    top: `${SIGN_AREA.y}px`,
    width: `${SIGN_AREA.width}px`,
    height: `${SIGN_AREA.height}px`,
  });
  setBannerTitle(STRINGS.defaultBannerTitle);
  document.fonts?.ready.then(() => fitSignText(el.signText));
  el.bar.setAttribute('aria-label', STRINGS.shelf.bookmarksLabel);
  $('not-ready-title').textContent = STRINGS.notReady.title;
  $('not-ready-adults').textContent = STRINGS.notReady.adults;
  preloadEmptySpot();
  // Genre rooms load in the background so the first tap on a tab is instant (9.5).
  setTimeout(() => SCENES.filter((sc) => sc.kind === 'room').forEach(preloadScene), 1500);
  creditsScreen = createCreditsScreen({ stage: el.stage, getTabOrder: () => settings().tabOrder });
  // Credits name the student art files, so the first scene waits for them (a local file, quick).
  loadCredits().then((list) => {
    credits = list;
    creditsScreen.setCredits(list);
    setStudentFiles(list);
    const card = list.find((c) => c.scene === 'shared' && /^empty-spot\.(webp|png|jpg)$/.test(c.file));
    if (card) {
      setStudentEmptySpot(`assets/scenes/shared/${card.file}`);
      state.rendered = '';
      renderShelf();
    }
    updateTheme();
    redrawScene();
    if (credits.length) renderBar();
  });

  bookView = createBookView({
    stage: el.stage,
    getSlotEl: slotElement,
    getTextScale: () => TEXT_SCALE[settings().textSize] ?? 1,
    getRecommendations: (book) => recommend(book, state.catalog?.visible ?? [], {
      onScreen: new Set(slotsFor(state.current).filter(Boolean)), lastShown: rot.lastShown, now: Date.now(),
    }),
    onChange: (open) => {
      if (open) {
        autoClose.poke();
        rot.openKey = bookView.openKey;
        sound.play('open');
      } else {
        autoClose.stop();
        sound.play('close');
        // Shelf Refresh waits 15 seconds after a close and never swaps this book out (8.5).
        rot.lastClosedKey = rot.openKey;
        rot.lastClosedAt = Date.now();
      }
    },
  });
  startTimers();
  sound.warm();
  panel = createPanel({ stage: el.stage, getModel: panelModel, actions: panelActions });

  // Approving a summary in another tab (the debug page) updates the shelves here too.
  window.addEventListener('storage', (e) => {
    if (e.key?.endsWith('approvals') || e.key?.endsWith('rejections')) {
      approvals.reload();
      recompute();
      panel.update();
    }
  });

  if (flags.demo) {
    const badge = $('demo-badge');
    badge.textContent = STRINGS.demoBadge;
    badge.hidden = false;
  }

  if (flags.grid) renderGridOverlay(el.stage);

  // Exposed for the debug page and for checking state from the browser console.
  window.bookSpotlight = {
    get sync() { return sync; },
    get panel() { return panel; },
    get theme() { return themeState.theme; },
    state, rot, bookView, lookups, approvals, kiosk, timers: { idleReset, autoClose },
    refreshNow: () => shelfRefresh(),
  };
  connectSheet();
}

boot();
