// Open book view (SPEC 7.4): the book slides out of its slot into a large panel; the X or a
// tap outside slides it back. "If you like this, try..." swaps in another book. Phase 7 adds sounds.

import { STRINGS } from '../strings.js';
import { bookCover } from './covers.js';
import { rectTransform, done, fade, isReducedMotion } from './animations.js';

export const PANEL = { x: 310, y: 150, width: 1300, height: 780 };
export const COVER = { x: PANEL.x + 70, y: PANEL.y + 90, width: 400, height: 600 };
export const TEXT_SCALE = { Normal: 1, Large: 1.2, 'Extra Large': 1.4 };

/**
 * The view's state. Only 'closed' accepts an open, only 'open' accepts a close, so a second
 * tap while a book is moving is ignored (SPEC 14). Pure, for tests.
 */
export function createViewState() {
  let state = 'closed';
  return {
    get state() { return state; },
    tryOpen() { if (state !== 'closed') return false; state = 'opening'; return true; },
    opened() { if (state === 'opening') state = 'open'; },
    tryClose() { if (state !== 'open') return false; state = 'closing'; return true; },
    closed() { state = 'closed'; },
  };
}

function stars(rating) {
  const wrap = document.createElement('div');
  wrap.className = 'ob-stars';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', STRINGS.openBook.rating(rating));
  const star = 'M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z';
  const icon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${star}"/></svg>`;
  const row = (cls) => `<div class="${cls}">${icon.repeat(5)}</div>`;
  wrap.innerHTML = `<div class="ob-stars-track">${row('ob-stars-empty')}${row('ob-stars-full')}</div><span class="ob-stars-number">${Number(rating).toFixed(1)}</span>`;
  wrap.querySelector('.ob-stars-full').style.width = `${(rating / 5) * 100}%`;
  return wrap;
}

// The "If you like this, try..." strip (8.9). Tapping a cover swaps the open book.
function recommendationStrip(recs, onPick) {
  const strip = document.createElement('div');
  strip.className = 'ob-recs';
  const label = document.createElement('p');
  label.className = 'ob-recs-label';
  label.textContent = STRINGS.openBook.recommendations;
  const row = document.createElement('div');
  row.className = 'ob-recs-row';
  for (const rec of recs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ob-rec';
    b.setAttribute('aria-label', STRINGS.shelf.openBookLabel(rec.title, rec.author));
    b.append(bookCover(rec));
    b.addEventListener('click', () => onPick(rec));
    row.append(b);
  }
  strip.append(label, row);
  return strip;
}

function buildPanel(book, recs = [], onPick = () => {}) {
  const panel = document.createElement('div');
  panel.className = 'open-book';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', STRINGS.shelf.openBookLabel(book.title, book.author));
  Object.assign(panel.style, {
    left: `${PANEL.x}px`, top: `${PANEL.y}px`, width: `${PANEL.width}px`, height: `${PANEL.height}px`,
  });

  const text = document.createElement('div');
  text.className = 'ob-text';
  const title = document.createElement('h2');
  title.className = 'ob-title';
  title.textContent = book.title;
  const author = document.createElement('p');
  author.className = 'ob-author';
  author.textContent = STRINGS.openBook.by(book.author);
  text.append(title, author);
  if (book.rating) text.append(stars(book.rating));
  const meta = [book.pages && STRINGS.openBook.pages(book.pages), book.year && STRINGS.openBook.published(book.year)].filter(Boolean);
  if (meta.length) {
    const m = document.createElement('p');
    m.className = 'ob-meta';
    for (const item of meta) {
      const span = document.createElement('span');
      span.textContent = item;
      m.append(span);
    }
    text.append(m);
  }
  if (book.summary) {
    const summary = document.createElement('div');
    summary.className = 'ob-summary';
    summary.textContent = book.summary;
    text.append(summary);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ob-close';
  close.setAttribute('aria-label', STRINGS.openBook.close);
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  if (recs.length) text.append(recommendationStrip(recs, onPick));

  panel.append(text, close);
  return { panel, close };
}

/**
 * stage: the stage element. getSlotEl(key): the book's current slot element, or null.
 * getTextScale(): 1, 1.2 or 1.4. onChange(isOpen): lets main.js run the auto-close timer.
 */
export function createBookView({
  stage, getSlotEl, getTextScale, getRecommendations = () => [], onChange = () => {},
}) {
  const view = createViewState();
  let current = null; // { book, backdrop, panel, cover }

  async function open(book, from) {
    if (!view.tryOpen()) return false;
    const backdrop = document.createElement('div');
    backdrop.className = 'book-backdrop';
    const { panel, cover } = buildBook(book);
    backdrop.addEventListener('click', () => closeBook());
    stage.append(backdrop, panel, cover);
    markLong(panel);
    current = { book, backdrop, panel, cover };
    getSlotEl(book.key)?.classList.add('is-lifted');
    onChange(true);

    if (isReducedMotion() || !from) {
      await Promise.all([fade(backdrop, 0, 1), fade(panel, 0, 1), fade(cover, 0, 1)]);
    } else {
      await Promise.all([
        fade(backdrop, 0, 1, 260),
        done(panel.animate([
          { opacity: 0, transform: 'translateX(-40px) scale(0.97)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 380, delay: 120, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' })),
        done(cover.animate([
          { transform: rectTransform(from, COVER), offset: 0 },
          { transform: `${rectTransform(from, COVER)} translateY(-6%)`, offset: 0.15 },
          { transform: 'none' },
        ], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' })),
      ]);
    }
    view.opened();
    return true;
  }

  function buildBook(book) {
    const { panel, close } = buildPanel(book, getRecommendations(book), (rec) => swap(rec));
    panel.style.setProperty('--text-scale', getTextScale());
    close.addEventListener('click', () => closeBook());
    panel.addEventListener('click', (e) => e.stopPropagation());
    const cover = bookCover(book);
    cover.classList.add('ob-cover');
    Object.assign(cover.style, {
      left: `${COVER.x}px`, top: `${COVER.y}px`, width: `${COVER.width}px`, height: `${COVER.height}px`,
    });
    return { panel, cover };
  }

  // The summary comes first: if the "try..." strip would leave it fewer than 4 lines
  // (long titles at Extra Large text), the strip is left out.
  const MIN_SUMMARY_LINES = 4;
  function markLong(panel) {
    const summary = panel.querySelector('.ob-summary');
    const recs = panel.querySelector('.ob-recs');
    if (summary && recs) {
      const line = parseFloat(getComputedStyle(summary).lineHeight) || 40;
      const fullHeight = Math.min(summary.scrollHeight, line * MIN_SUMMARY_LINES);
      if (summary.clientHeight + 2 < fullHeight) recs.remove();
    }
    if (summary && summary.scrollHeight > summary.clientHeight + 2) summary.classList.add('is-long');
  }

  // A recommendation was tapped: the new book replaces the open one in place (8.9).
  async function swap(book) {
    if (view.state !== 'open' || !current) return false;
    const old = current;
    const { panel, cover } = buildBook(book);
    old.panel.after(panel);
    panel.after(cover);
    markLong(panel);
    getSlotEl(old.book.key)?.classList.remove('is-lifted');
    getSlotEl(book.key)?.classList.add('is-lifted');
    current = { ...old, book, panel, cover };
    onChange(true);
    await Promise.all([fade(panel, 0, 1, 240), fade(cover, 0, 1, 240), fade(old.panel, 1, 0, 200), fade(old.cover, 1, 0, 200)]);
    old.panel.remove();
    old.cover.remove();
    return true;
  }

  async function closeBook({ instant = false } = {}) {
    if (!view.tryClose()) return false;
    const { book, backdrop, panel, cover } = current;
    const slotEl = getSlotEl(book.key);
    const to = slotEl && slotEl.dataset.rect ? JSON.parse(slotEl.dataset.rect) : null;

    if (!instant) {
      if (isReducedMotion() || !to) {
        await Promise.all([fade(backdrop, 1, 0), fade(panel, 1, 0), fade(cover, 1, 0)]);
      } else {
        await Promise.all([
          fade(backdrop, 1, 0, 320),
          fade(panel, 1, 0, 200),
          done(cover.animate([{ transform: 'none' }, { transform: rectTransform(to, COVER) }],
            { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' })),
        ]);
      }
    }
    backdrop.remove();
    panel.remove();
    cover.remove();
    // The slot may have been redrawn while the book was open, so look it up again.
    getSlotEl(book.key)?.classList.remove('is-lifted');
    current = null;
    view.closed();
    onChange(false);
    return true;
  }

  return {
    open,
    close: closeBook,
    swap,
    get state() { return view.state; },
    get openKey() { return current?.book.key ?? null; },
  };
}
