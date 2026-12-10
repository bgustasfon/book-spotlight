// Teacher panel (SPEC 11): the hidden corner, the owl, the passcode keypad and the panel
// pages. Logic lives in panelState.js; main.js supplies the data and the actions.

import { STRINGS } from '../strings.js';
import { PANEL_CORNER, TEMPLATE_COPY_URL } from '../config.js';
import {
  createHold, needsPasscode, createKeypad, panelStatus, reviewSeenId, pauseLeft, formatLeft, shortKey,
} from '../panelState.js';
import { needsCareful } from '../summaries.js';
import { RATING_SITE } from '../catalog.js';
import { bookCover } from './covers.js';
import { isReducedMotion, done, fade } from './animations.js';

const P = STRINGS.panel;

function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function button(cls, text, onClick) {
  const b = h('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

const timeText = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// The owl: decoration to students, a "something new" signal to adults (11.2).
const OWL_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path class="owl-body" d="M14 22c0-9 8-15 18-15s18 6 18 15v18c0 11-8 18-18 18s-18-7-18-18z"/>
  <path class="owl-ear" d="M15 12l7 7-8 3zM49 12l-7 7 8 3z"/>
  <path class="owl-belly" d="M22 40c0-6 4-9 10-9s10 3 10 9-4 12-10 12-10-6-10-12z"/>
  <circle class="owl-eye" cx="24" cy="25" r="7"/><circle class="owl-eye" cx="40" cy="25" r="7"/>
  <g class="owl-pupils"><circle cx="24" cy="25" r="3"/><circle cx="40" cy="25" r="3"/></g>
  <path class="owl-beak" d="M29.5 31h5L32 35z"/>
  <path class="owl-feet" d="M26 57v3M30 57v3M34 57v3M38 57v3"/>
</svg>`;

/** A one-at-a-time carousel with arrows and swipe. A tap on a button never counts as a swipe. */
function createCarousel({ renderItem, keyOf, emptyText, onShow = () => {} }) {
  const root = h('div', 'pc-carousel');
  const viewport = h('div', 'pc-viewport');
  const nav = h('div', 'pc-nav');
  const prev = button('pc-arrow', '', () => go(-1));
  const next = button('pc-arrow', '', () => go(1));
  prev.setAttribute('aria-label', P.checkPage.prev);
  next.setAttribute('aria-label', P.checkPage.next);
  prev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const position = h('span', 'pc-position');
  nav.append(prev, position, next);
  root.append(viewport, nav);

  let items = [];
  let index = 0;
  let shownKey = null;

  function show(dir = 0) {
    if (!items.length) {
      viewport.replaceChildren(h('p', 'pc-empty', emptyText));
      nav.hidden = true;
      shownKey = null;
      return;
    }
    nav.hidden = false;
    index = Math.min(Math.max(index, 0), items.length - 1);
    const item = items[index];
    shownKey = keyOf(item);
    onShow(item); // first, so a card that is new right now is drawn with its "!"
    const card = renderItem(item);
    viewport.replaceChildren(card);
    position.textContent = P.checkPage.position(index + 1, items.length);
    prev.disabled = index === 0;
    next.disabled = index === items.length - 1;
    if (dir && !isReducedMotion()) {
      card.animate([{ opacity: 0, transform: `translateX(${dir * 60}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    } else if (dir) {
      fade(card, 0, 1, 160);
    }
  }

  function go(dir) {
    const to = index + dir;
    if (to < 0 || to >= items.length) return;
    index = to;
    show(dir);
  }

  // Swipe: horizontal drag of 60 px or more. Pointers that start on a button are ignored.
  let startX = null;
  viewport.addEventListener('pointerdown', (e) => {
    startX = e.target.closest('button') ? null : e.clientX;
  });
  viewport.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const scale = viewport.getBoundingClientRect().width / viewport.offsetWidth || 1;
    const dx = (e.clientX - startX) / scale;
    startX = null;
    if (Math.abs(dx) >= 60) go(dx < 0 ? 1 : -1);
  });
  viewport.addEventListener('pointercancel', () => { startX = null; });

  return {
    el: root,
    /** New list: stays on the same item if it is still there, otherwise the one now in its place. */
    set(list) {
      const keep = shownKey;
      items = list;
      const at = items.findIndex((x) => keyOf(x) === keep);
      if (at >= 0) {
        index = at;
        // Same item still showing: leave it alone so nothing flickers.
        if (viewport.firstChild && !viewport.querySelector('.pc-empty')) {
          position.textContent = P.checkPage.position(index + 1, items.length);
          prev.disabled = index === 0;
          next.disabled = index === items.length - 1;
          return;
        }
      }
      show();
    },
  };
}

/**
 * stage: the stage element.
 * getModel(): { settings, cards, review, unrated, seen, connected, demo, sync, sheetKey, switches, pauseUntil, bookCount }
 * actions: { markSeen(ids), approve(id), reject(id), connect(link), disconnect(), refreshNow(),
 *            checkConnections(onResult), setSwitches(s), togglePause(), clearRibbons(), onOpenChange(open) }
 */
export function createPanel({ stage, getModel, actions }) {
  // ---------- Corner and owl ----------
  const corner = h('div', 'panel-corner');
  Object.assign(corner.style, { width: `${PANEL_CORNER.size}px`, height: `${PANEL_CORNER.size}px` });
  const owl = h('div', 'owl');
  owl.innerHTML = OWL_SVG;
  owl.hidden = true;
  corner.append(owl);
  stage.append(corner);

  // A ring that fills while an adult holds, so they know the hold is working. It only shows
  // after the first second, so a student's quick tap in the corner reveals nothing.
  const ring = h('div', 'hold-ring');
  ring.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/></svg>';
  corner.append(ring);
  const showRing = (on) => {
    ring.classList.toggle('is-holding', on);
    ring.style.setProperty('--hold-ms', `${PANEL_CORNER.holdMs}ms`);
  };
  const hold = createHold({ onHeld: () => { showRing(false); open(); }, ms: PANEL_CORNER.holdMs });
  const pointers = new Set();
  corner.addEventListener('pointerdown', (e) => {
    pointers.add(e.pointerId);
    // Capture keeps the hold going if the finger or mouse wobbles a little past the corner's edge.
    try { corner.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    if (pointers.size === 1) { hold.start(); showRing(true); }
    else { hold.cancel(); showRing(false); } // a second finger is a student playing, not an adult holding
  });
  const lift = (e) => {
    pointers.delete(e.pointerId);
    hold.cancel();
    showRing(false);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) corner.addEventListener(type, lift);
  // A long press would otherwise open the browser's menu, or the iPad callout, and end the hold.
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) corner.addEventListener(type, (e) => e.preventDefault());

  // ---------- Panel shell ----------
  const root = h('div', 'panel');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', P.label);
  const head = h('header', 'panel-head');
  const backBtn = button('panel-back', P.back, () => showPage('main'));
  const title = h('h2', 'panel-title', P.title);
  const closeBtn = button('panel-close', P.close, () => close());
  head.append(backBtn, title, closeBtn);
  const body = h('div', 'panel-body');
  root.append(head, body);
  stage.append(root);

  let page = null; // { name, refresh, leave }
  let isOpen = false;
  let sessionNew = new Set(); // cards that were new when first shown this visit keep their "!"
  let keypad = null;

  // ---------- Pages ----------
  function mainPage() {
    const el = h('div', 'pp-main');
    const banner = h('div', 'pm-banner');
    banner.append(h('div', 'pm-banner-text', P.noSheet), h('div', 'pm-banner-hint', P.noSheetHint), button('pm-banner-btn', P.openSetup, () => showPage('setup')));

    const bigs = h('div', 'pm-bigs');
    const big = (name, onClick) => {
      const b = button('pm-big', '', onClick);
      const label = h('span', 'pm-big-label');
      const hint = h('span', 'pm-big-hint', P[`${name}Hint`]);
      const badge = h('span', 'badge', '!');
      badge.setAttribute('aria-label', P.newBadge);
      b.append(label, hint, badge);
      bigs.append(b);
      return { label, badge, name };
    };
    const setup = big('setup', () => showPage('setup'));
    const check = big('check', () => showPage('check'));
    const review = big('review', () => showPage('review'));
    const ratings = big('ratings', () => showPage('ratings'));
    ratings.badge.hidden = true; // finding stars is optional, so it never raises the owl or a badge

    const sw = h('section', 'pm-switches');
    sw.append(h('h3', null, P.switches), h('p', 'pp-hint', P.switchesHint));
    const grid = h('div', 'pm-switch-grid');
    sw.append(grid);
    const tile = (name) => {
      const t = h('div', 'pm-tile');
      t.append(h('div', 'pm-tile-name', name));
      grid.append(t);
      return t;
    };

    // Sound and volume
    const soundTile = tile(P.sound);
    const soundBtn = button('pm-toggle', '', () => {
      const s = getModel().switches;
      actions.setSwitches({ ...s, sound: !s.sound });
    });
    const vol = document.createElement('input');
    vol.type = 'range';
    vol.min = '0';
    vol.max = '100';
    vol.step = '5';
    vol.className = 'pm-volume';
    vol.setAttribute('aria-label', P.volume);
    vol.addEventListener('change', () => actions.setSwitches({ ...getModel().switches, volume: Number(vol.value) }));
    soundTile.append(soundBtn, vol, h('p', 'pp-hint', P.soundLater));

    // Refresh Now
    const refreshTile = tile(P.refreshNow);
    const refreshBtn = button('pm-action', P.refreshNow, async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = P.refreshing;
      await actions.refreshNow();
      refreshBtn.disabled = false;
      refreshBtn.textContent = P.refreshNow;
      refresh();
    });
    const refreshNote = h('p', 'pp-hint');
    refreshTile.append(refreshBtn, refreshNote);

    // Pause Rotation
    const pauseTile = tile(P.pause);
    const pauseBtn = button('pm-toggle', '', () => { actions.togglePause(); refresh(); });
    const pauseNote = h('p', 'pp-hint');
    pauseTile.append(pauseBtn, pauseNote);

    // Full Screen. It must be asked for straight from the tap, so it lives here, not in a timer.
    // Full screen from F11 is invisible to the page, so this can read Off then; a tap still works.
    const fullTile = tile(P.fullScreen);
    const fullNote = h('p', 'pp-hint', P.fullScreenHint);
    const fullBtn = button('pm-toggle', '', async () => {
      // Some browsers (and embedded previews) never answer the request, so give up after 1.5 s.
      const noAnswer = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500));
      try {
        if (document.fullscreenElement) await Promise.race([document.exitFullscreen(), noAnswer]);
        else await Promise.race([document.documentElement.requestFullscreen(), noAnswer]);
        fullNote.textContent = P.fullScreenHint;
      } catch {
        fullNote.textContent = P.fullScreenFailed;
      }
      refresh();
    });
    fullTile.append(fullBtn, fullNote);
    const onFullChange = () => refresh();
    document.addEventListener('fullscreenchange', onFullChange);

    // Clear New Ribbons, with "Are you sure?"
    const ribbonTile = tile(P.clearRibbons);
    const ribbonNote = h('p', 'pp-hint', P.clearRibbonsHint);
    const ribbonBtn = button('pm-action', P.clearRibbons, () => {
      confirmBox(ribbonTile, P.clearRibbonsSure, P.clearRibbonsYes, () => {
        actions.clearRibbons();
        ribbonNote.textContent = P.clearRibbonsDone;
      });
    });
    ribbonTile.append(ribbonBtn, ribbonNote);

    el.append(banner, bigs, sw);

    const tick = setInterval(() => refresh(), 30 * 1000); // keeps the pause time current
    function refresh() {
      const m = getModel();
      const st = panelStatus({ cards: m.cards, review: m.review, seen: m.seen, owlAlert: m.settings.owlAlert, connected: m.connected });
      banner.hidden = m.connected;
      setup.label.textContent = P.setup;
      setup.badge.hidden = !st.setupAlert;
      check.label.textContent = P.check(st.checkCount);
      check.badge.hidden = !st.checkUnseen;
      review.label.textContent = P.review(st.reviewCount);
      review.badge.hidden = !st.reviewUnseen;
      ratings.label.textContent = P.ratings(m.unrated?.length ?? 0);

      soundBtn.textContent = m.switches.sound ? P.on : P.off;
      soundBtn.classList.toggle('is-on', m.switches.sound);
      soundBtn.setAttribute('aria-pressed', String(m.switches.sound));
      if (document.activeElement !== vol) vol.value = String(m.switches.volume);
      vol.disabled = !m.switches.sound;

      refreshNote.textContent = m.sync?.lastSyncedAt ? P.setupPage.lastSynced(timeText(m.sync.lastSyncedAt)) : P.refreshHint;
      refreshBtn.hidden = !m.connected;
      const left = pauseLeft(m.pauseUntil);
      pauseBtn.textContent = left ? P.on : P.off;
      pauseBtn.classList.toggle('is-on', !!left);
      pauseBtn.setAttribute('aria-pressed', String(!!left));
      pauseNote.textContent = left ? P.pauseOn(formatLeft(left, P.units)) : P.pauseOff(m.settings.pauseLengthMin);

      const full = Boolean(document.fullscreenElement);
      fullBtn.textContent = full ? P.on : P.off;
      fullBtn.classList.toggle('is-on', full);
      fullBtn.setAttribute('aria-pressed', String(full));
    }
    return {
      name: 'main', el, refresh,
      leave: () => { clearInterval(tick); document.removeEventListener('fullscreenchange', onFullChange); },
    };
  }

  function setupPage() {
    const el = h('div', 'pp-setup');
    const left = h('div', 'ps-col');
    const right = h('div', 'ps-col');

    // Template and publishing steps
    const tmpl = h('section', 'pp-section');
    const tmplBtn = button('pm-action', P.setupPage.template, () => {
      if (TEMPLATE_COPY_URL) window.open(TEMPLATE_COPY_URL, '_blank', 'noopener');
    });
    tmplBtn.disabled = !TEMPLATE_COPY_URL;
    tmpl.append(h('h3', null, P.setupPage.template), h('p', 'pp-hint', TEMPLATE_COPY_URL ? P.setupPage.templateHint : P.setupPage.templateMissing), tmplBtn);

    const steps = h('section', 'pp-section');
    const ol = h('ol', 'ps-steps');
    for (const s of P.setupPage.steps) ol.append(h('li', null, s));
    steps.append(h('h3', null, P.setupPage.stepsTitle), ol);

    const connect = h('div', 'ps-connect');
    const input = document.createElement('input');
    input.type = 'url';
    input.className = 'ps-input';
    input.placeholder = P.setupPage.paste;
    input.autocomplete = 'off';
    input.spellcheck = false;
    // The kiosk blocks text selection; the paste box needs it back.
    input.addEventListener('selectstart', (e) => e.stopPropagation());
    const connectBtn = button('pm-action', P.setupPage.connect, async () => {
      connectBtn.disabled = true;
      connectBtn.textContent = P.setupPage.connecting;
      result.className = 'ps-result';
      result.textContent = '';
      const r = await actions.connect(input.value);
      connectBtn.disabled = false;
      connectBtn.textContent = P.setupPage.connect;
      result.textContent = r.ok ? P.setupPage.connected(r.count) : r.message;
      result.classList.add(r.ok ? 'is-ok' : 'is-error');
      if (r.ok) input.value = '';
      refresh();
    });
    const result = h('p', 'ps-result');
    connect.append(input, connectBtn);
    steps.append(connect, result, h('p', 'pp-hint', STRINGS.sheet.republishDelay));
    left.append(tmpl, steps);

    // Status, check connections, disconnect
    const status = h('section', 'pp-section');
    const statusText = h('p', 'ps-status');
    const keyText = h('p', 'pp-hint');
    const disconnectBtn = button('pm-action is-danger', P.setupPage.disconnect, () => {
      confirmBox(status, P.setupPage.disconnectSure, P.setupPage.disconnectYes, () => {
        actions.disconnect();
        refresh();
      });
    });
    status.append(h('h3', null, P.setupPage.statusTitle), statusText, keyText, disconnectBtn);

    const checks = h('section', 'pp-section');
    const list = h('ul', 'ps-checks');
    const checkBtn = button('pm-action', P.setupPage.check, async () => {
      checkBtn.disabled = true;
      checkBtn.textContent = P.setupPage.checking;
      await actions.checkConnections((results) => {
        list.replaceChildren(...results.map((r) => {
          const li = h('li', `is-${r.status}`);
          li.append(h('span', 'ps-source', P.setupPage.sources[r.id]), h('span', 'ps-state', P.setupPage.status[r.status]));
          return li;
        }));
      });
      checkBtn.disabled = false;
      checkBtn.textContent = P.setupPage.check;
    });
    checks.append(h('h3', null, P.setupPage.checkTitle), checkBtn, list);
    right.append(status, checks);
    el.append(left, right);

    function refresh() {
      const m = getModel();
      const s = m.sync;
      let text = P.setupPage.neverSynced;
      if (m.demo) text = P.setupPage.demo;
      else if (!m.connected) text = P.noSheetHint;
      else if (s?.lastError && s?.lastAttemptAt) text = P.setupPage.syncFailed(timeText(s.lastAttemptAt));
      else if (s?.lastSyncedAt) text = P.setupPage.lastSynced(timeText(s.lastSyncedAt));
      statusText.textContent = text;
      keyText.textContent = m.sheetKey && !m.demo ? P.setupPage.sheetKey(shortKey(m.sheetKey)) : '';
      disconnectBtn.hidden = !m.sheetKey || m.demo;
    }
    return { name: 'setup', el, refresh };
  }

  function checkPage() {
    const el = h('div', 'pp-carousel-page');
    const carousel = createCarousel({
      keyOf: (c) => c.id,
      emptyText: P.checkPage.none,
      renderItem: (c) => {
        const card = h('article', 'flag-card');
        const name = h('div', 'flag-name', c.name);
        if (sessionNew.has(c.id)) name.append(h('span', 'badge', '!'));
        card.append(name, h('p', 'flag-top', c.top), h('p', 'flag-middle', c.middle), h('p', 'flag-bottom', c.bottom));
        if (c.type === 'summaryNeedsApproval' && !c.cells.length) card.append(button('pm-action', P.checkPage.openReview, () => showPage('review')));
        return card;
      },
      onShow: (c) => {
        const m = getModel();
        const st = panelStatus({ cards: m.cards, review: m.review, seen: m.seen });
        if (st.cardUnseen(c)) {
          sessionNew.add(c.id);
          actions.markSeen([c.id]);
        }
      },
    });
    el.append(carousel.el);
    return { name: 'check', el, refresh: () => carousel.set(getModel().cards) };
  }

  function reviewPage() {
    const el = h('div', 'pp-carousel-page');
    const carousel = createCarousel({
      keyOf: (r) => r.id,
      emptyText: P.reviewPage.none,
      renderItem: (r) => {
        const card = h('article', 'review-card');
        const cover = bookCover({ ...r.book, cover: r.cover });
        cover.classList.add('rc-cover');
        const text = h('div', 'rc-text');
        text.append(h('h3', 'rc-title', r.book.title), h('p', 'rc-author', STRINGS.openBook.by(r.book.author)));
        if (needsCareful(r.summary)) text.append(h('p', 'rc-careful', P.reviewPage.careful));
        const summary = h('div', 'rc-summary', r.summary);
        summary.addEventListener('pointerdown', (e) => e.stopPropagation()); // scrolling the summary isn't a swipe
        text.append(summary, h('p', 'pp-hint', P.reviewPage.from(r.source)));
        const btns = h('div', 'rc-buttons');
        const yes = button('rc-btn is-approve', P.reviewPage.approve, () => actions.approve(r.id));
        const no = button('rc-btn is-reject', P.reviewPage.reject, () => actions.reject(r.id));
        yes.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>');
        no.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
        btns.append(yes, no);
        text.append(btns);
        card.append(cover, text);
        return card;
      },
      onShow: (r) => actions.markSeen([reviewSeenId(r.id)]),
    });
    el.append(carousel.el);
    return { name: 'review', el, refresh: () => carousel.set(getModel().review) };
  }

  // Find Ratings (Phase 9.7): nothing here opens a website on the kiosk. The adult reads what to
  // search and does it on their own computer, so the kiosk stays full screen and off the web.
  function ratingsPage() {
    const R = P.ratingsPage;
    const el = h('div', 'pp-carousel-page');
    const carousel = createCarousel({
      keyOf: (r) => r.id,
      emptyText: R.none,
      renderItem: (r) => {
        const card = h('article', 'review-card rating-card');
        const cover = bookCover({ ...r.book, cover: r.cover });
        cover.classList.add('rc-cover');
        const text = h('div', 'rc-text');
        text.append(h('h3', 'rc-title', r.book.title), h('p', 'rc-author', STRINGS.openBook.by(r.book.author)));
        const steps = h('ol', 'rt-steps');
        const s1 = h('li', null, R.step1(RATING_SITE));
        s1.append(h('span', 'rt-search', r.book.title));
        steps.append(s1, h('li', null, R.step2), h('li', null, R.step3(r.cell)));
        text.append(h('p', 'rt-lead', R.lead), steps, h('p', 'pp-hint', R.after));
        const link = h('p', 'pp-hint rt-link', `${R.link} `);
        link.append(h('span', 'rt-url', r.url));
        text.append(link);
        card.append(cover, text);
        return card;
      },
    });
    el.append(carousel.el);
    return { name: 'ratings', el, refresh: () => carousel.set(getModel().unrated ?? []) };
  }

  function keypadPage(code, onOk) {
    const el = h('div', 'pp-keypad');
    // One keypad per passcode, kept between opens, so closing the panel can't skip the lockout.
    if (!keypad || keypad.code !== code) keypad = { code, pad: createKeypad({ code }) };
    const { pad } = keypad;
    pad.clear();
    const dots = h('div', 'kp-dots');
    const message = h('p', 'kp-message');
    const keys = h('div', 'kp-keys');
    const paint = () => {
      dots.replaceChildren(...[0, 1, 2, 3].map((i) => h('span', i < pad.entered.length ? 'is-filled' : '')));
      keys.classList.toggle('is-locked', pad.locked);
      if (pad.locked) message.textContent = P.keypad.locked(Math.ceil(pad.lockedFor / 1000));
      else if (message.dataset.kind === 'locked') { message.textContent = ''; message.dataset.kind = ''; }
    };
    const shake = () => {
      if (isReducedMotion()) return done(dots.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }], { duration: 400 }));
      return done(dots.animate([0, -18, 16, -12, 8, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 420, easing: 'ease-out' }));
    };
    const press = (d) => {
      const r = pad.press(d);
      paint();
      if (r === 'ok') onOk();
      else if (r === 'wrong') { message.textContent = P.keypad.wrong; message.dataset.kind = 'wrong'; shake(); } else if (r === 'locked') { message.dataset.kind = 'locked'; paint(); shake(); }
    };
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9]) keys.append(button('kp-key', String(d), () => press(d)));
    keys.append(button('kp-key is-small', P.cancel, () => close()), button('kp-key', '0', () => press(0)), button('kp-key is-small', P.keypad.delete, () => { pad.back(); paint(); }));
    el.append(h('h3', 'kp-title', P.keypad.title), dots, message, keys);
    paint();
    const tick = setInterval(paint, 1000);
    return { name: 'keypad', el, refresh: () => {}, leave: () => clearInterval(tick) };
  }

  // An in-panel "Are you sure?" (no browser pop-ups on a kiosk).
  function confirmBox(host, question, yesText, onYes) {
    host.querySelector('.pp-confirm')?.remove();
    const box = h('div', 'pp-confirm');
    const no = button('pm-action is-quiet', P.cancel, () => box.remove());
    const yes = button('pm-action is-danger', yesText, () => { box.remove(); onYes(); });
    const row = h('div', 'pp-confirm-row');
    row.append(no, yes);
    box.append(h('p', null, question), row);
    host.append(box);
  }

  const PAGES = { main: mainPage, setup: setupPage, check: checkPage, review: reviewPage, ratings: ratingsPage };

  function showPage(name, built) {
    page?.leave?.();
    page = built ?? PAGES[name]();
    body.replaceChildren(page.el);
    body.scrollTop = 0;
    backBtn.hidden = page.name === 'main' || page.name === 'keypad';
    title.textContent = { main: P.title, setup: P.setup, check: P.checkPage.title, review: P.reviewPage.title, ratings: P.ratingsPage.title, keypad: P.title }[page.name];
    page.refresh();
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    sessionNew = new Set();
    root.hidden = false;
    actions.onOpenChange(true);
    const { settings } = getModel();
    if (needsPasscode(settings)) showPage('keypad', keypadPage(settings.passcode, () => showPage('main')));
    else showPage('main');
    if (!isReducedMotion()) root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    page?.leave?.();
    page = null;
    body.replaceChildren();
    root.hidden = true;
    actions.onOpenChange(false);
  }

  return {
    open,
    close, // also re-locks: the next open asks for the passcode again
    get isOpen() { return isOpen; },
    get page() { return page?.name ?? null; },
    /** Data changed (sync, lookup, approval): refresh the owl and whatever page is showing. */
    update() {
      const m = getModel();
      owl.hidden = !panelStatus({ cards: m.cards, review: m.review, seen: m.seen, owlAlert: m.settings.owlAlert, connected: m.connected }).owl;
      if (isOpen && page && page.name !== 'keypad') page.refresh();
    },
  };
}
