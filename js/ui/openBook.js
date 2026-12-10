// Open book view (SPEC 7.4): the book flies out of its slot as a closed book, then its front
// cover swings open on the spine. The inside of the cover is the left page, with the cover art;
// the right page holds the summary. The X or a tap outside closes it the same way, backwards.
// "If you like this, try..." swaps in another book.

import { STRINGS } from '../strings.js';
import { bookCover } from './covers.js';
import { rectTransform, done, fade, isReducedMotion } from './animations.js';

// The spread is centred on the stage: the cover board (left when open) and the page (right).
export const SPINE_X = 840;
export const BOARD = { x: SPINE_X, y: 150, width: 520, height: 780 }; // closed: the front cover over the page
export const PANEL = { x: SPINE_X, y: 150, width: 760, height: 780 }; // the right page
export const COVER = { x: SPINE_X - BOARD.width + 60, y: BOARD.y + 90, width: 400, height: 600 }; // art on the left page
const CLOSED_PAGE = `scaleX(${BOARD.width / PANEL.width})`; // the page tucked under the closed cover
const OPEN_HINGE = 'rotateY(-180deg)';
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
    // A recommendation turning the page (8.9): no close or second swap until it lands.
    trySwap() { if (state !== 'open') return false; state = 'swapping'; return true; },
    swapped() { if (state === 'swapping') state = 'open'; },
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
  const facts = document.createElement('div');
  facts.className = 'ob-facts';
  if (book.rating) facts.append(stars(book.rating));
  const meta = [book.pages && STRINGS.openBook.pages(book.pages), book.year && STRINGS.openBook.published(book.year)].filter(Boolean);
  if (meta.length) {
    const m = document.createElement('p');
    m.className = 'ob-meta';
    for (const item of meta) {
      const span = document.createElement('span');
      span.textContent = item;
      m.append(span);
    }
    facts.append(m);
  }
  if (facts.childElementCount) text.append(facts);
  // Teacher Picks (Phase 10): who recommended it, and their note in their own words.
  if (book.teacherPick) {
    const card = document.createElement('div');
    card.className = 'ob-pick';
    const who = document.createElement('p');
    who.className = 'ob-pick-who';
    who.textContent = STRINGS.openBook.teacherPick(book.teacherPick);
    card.append(who);
    if (book.teacherNote) {
      const note = document.createElement('p');
      note.className = 'ob-pick-note';
      note.textContent = book.teacherNote;
      card.append(note);
    }
    text.append(card);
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
    const { panel, board, hinge, text } = buildBook(book);
    backdrop.addEventListener('click', () => closeBook());
    stage.append(backdrop, panel, board);
    fitText(panel);
    current = { book, backdrop, panel, board, hinge, text };
    getSlotEl(book.key)?.classList.add('is-lifted');
    onChange(true);

    // Static styles are the open book; the animations below start from the closed one.
    if (isReducedMotion() || !from) {
      await Promise.all([fade(backdrop, 0, 1), fade(panel, 0, 1), fade(board, 0, 1)]);
    } else {
      const FLY = 440;
      const SWING = 720;
      const shadeFront = hinge.querySelector('.ob-face-front .ob-shade');
      const shadeBack = hinge.querySelector('.ob-face-back .ob-shade');
      await Promise.all([
        fade(backdrop, 0, 1, 300),
        // Out of the slot, a little lift, into the middle of the screen as a closed book.
        done(board.animate([
          { transform: rectTransform(from, BOARD) },
          { transform: `${rectTransform(from, BOARD)} translateY(-5%)`, offset: 0.18 },
          { transform: 'none' },
        ], { duration: FLY, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' })),
        // The cover swings open on the spine.
        done(hinge.animate([{ transform: 'rotateY(0deg)' }, { transform: OPEN_HINGE }],
          { duration: SWING, delay: FLY, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'backwards' })),
        done(shadeFront.animate([{ opacity: 0 }, { opacity: 0.45 }],
          { duration: SWING / 2, delay: FLY, easing: 'ease-in', fill: 'backwards' })),
        done(shadeBack.animate([{ opacity: 0.45 }, { opacity: 0 }],
          { duration: SWING / 2, delay: FLY + SWING / 2, easing: 'ease-out', fill: 'backwards' })),
        // The page waits under the closed cover, then opens out to full width.
        done(panel.animate([
          { opacity: 0, transform: CLOSED_PAGE },
          { opacity: 1, transform: CLOSED_PAGE, offset: 0.4 },
          { opacity: 1, transform: CLOSED_PAGE, offset: 0.55 },
          { opacity: 1, transform: 'none' },
        ], { duration: FLY + SWING * 0.7, easing: 'ease-in-out', fill: 'backwards' })),
        ...[text, panel.querySelector('.ob-close')].map((el) => done(el.animate([{ opacity: 0 }, { opacity: 1 }],
          { duration: 300, delay: FLY + SWING * 0.6, easing: 'ease-out', fill: 'backwards' }))),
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

    // The cover board: a hinge that turns on the spine, with the cover on the front and the
    // inside of the cover (the left page, showing the cover art) on the back.
    const board = document.createElement('div');
    board.className = 'ob-board';
    Object.assign(board.style, {
      left: `${BOARD.x}px`, top: `${BOARD.y}px`, width: `${BOARD.width}px`, height: `${BOARD.height}px`,
    });
    board.addEventListener('click', (e) => e.stopPropagation()); // a tap on the left page keeps the book open
    const hinge = document.createElement('div');
    hinge.className = 'ob-hinge';
    hinge.style.transform = OPEN_HINGE;
    const front = document.createElement('div');
    front.className = 'ob-face ob-face-front';
    front.append(bookCover(book));
    const back = document.createElement('div');
    back.className = 'ob-face ob-face-back';
    const art = bookCover(book);
    art.classList.add('ob-cover');
    Object.assign(art.style, {
      left: `${COVER.x - (SPINE_X - BOARD.width)}px`, top: `${COVER.y - BOARD.y}px`,
      width: `${COVER.width}px`, height: `${COVER.height}px`,
    });
    back.append(art);
    for (const face of [front, back]) {
      const shade = document.createElement('div');
      shade.className = 'ob-shade';
      face.append(shade);
    }
    hinge.append(front, back);
    board.append(hinge);
    return { panel, board, hinge, text: panel.querySelector('.ob-text') };
  }

  // No scrolling (SPEC 8.8, Brad 2026-12-09): the whole summary must fit the page. The summary comes first,
  // so the "try..." strip makes way before the summary text shrinks too far. Text shrinks one pixel at a
  // time, never below 75% of the Text Size setting; a summary still too long after that ends with "...".
  const SHRINK_WITH_RECS = 0.88;
  const SHRINK_FLOOR = 0.75;
  function fitText(panel) {
    const summary = panel.querySelector('.ob-summary');
    if (!summary) return;
    summary.style.fontSize = '';
    const base = parseFloat(getComputedStyle(summary).fontSize) || 27;
    const fits = () => summary.scrollHeight <= summary.clientHeight + 1;
    const shrinkTo = (floor) => {
      let size = parseFloat(summary.style.fontSize) || base;
      while (!fits() && size > base * floor) {
        size -= 1;
        summary.style.fontSize = `${size}px`;
      }
      return fits();
    };
    if (shrinkTo(SHRINK_WITH_RECS)) return;
    const recs = panel.querySelector('.ob-recs');
    if (recs) {
      recs.remove();
      summary.style.fontSize = '';
      if (shrinkTo(SHRINK_WITH_RECS)) return;
    }
    if (shrinkTo(SHRINK_FLOOR)) return;
    clampWords(summary);
  }

  // Trims whole words until the text fits, then adds "...".
  function clampWords(summary) {
    const words = summary.textContent.split(/\s+/);
    let lo = 1;
    let hi = words.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      summary.textContent = `${words.slice(0, mid).join(' ')}...`;
      if (summary.scrollHeight <= summary.clientHeight + 1) lo = mid; else hi = mid - 1;
    }
    summary.textContent = `${words.slice(0, lo).join(' ').replace(/[,;:.!?]+$/, '')}...`;
  }

  // A recommendation was tapped (8.9): the right page turns over like a real page, from the spine
  // to the left, and the new book is underneath. The turning leaf carries the old page on its
  // front and blank paper on its back, which lands over the old cover before fading away.
  const TURN = 760;
  let turning = null; // the page turn in progress, so a close tap can wait for it
  function swap(book) {
    if (!current || !view.trySwap()) return Promise.resolve(false);
    turning = turnPage(book).finally(() => { turning = null; });
    return turning;
  }
  async function turnPage(book) {
    const old = current;
    const { panel, board, hinge, text } = buildBook(book);
    old.panel.before(panel); // underneath the old page
    old.board.before(board);
    fitText(panel);
    getSlotEl(old.book.key)?.classList.remove('is-lifted');
    getSlotEl(book.key)?.classList.add('is-lifted');
    current = { ...old, book, panel, board, hinge, text };
    onChange(true); // the page-flip sound

    if (isReducedMotion()) {
      await Promise.all([fade(old.panel, 1, 0, 200), fade(old.board, 1, 0, 200)]);
      old.panel.remove();
    } else {
      const leaf = document.createElement('div');
      leaf.className = 'ob-leaf';
      Object.assign(leaf.style, {
        left: `${PANEL.x}px`, top: `${PANEL.y}px`, width: `${PANEL.width}px`, height: `${PANEL.height}px`,
      });
      const front = old.panel;
      front.classList.add('ob-leaf-front');
      Object.assign(front.style, { left: '0px', top: '0px' });
      const back = document.createElement('div');
      back.className = 'ob-leaf-back';
      const shade = document.createElement('div');
      shade.className = 'ob-leaf-shade';
      leaf.append(front, back, shade);
      stage.append(leaf);
      const ease = 'cubic-bezier(.42,.04,.3,1)';
      await Promise.all([
        done(leaf.animate([
          { transform: 'perspective(2600px) rotateY(0deg)' },
          { transform: 'perspective(2600px) rotateY(-180deg)' },
        ], { duration: TURN, easing: ease, fill: 'forwards' })),
        // A little shadow as the page lifts, gone as it lands.
        done(shade.animate([{ opacity: 0 }, { opacity: 0.35, offset: 0.5 }, { opacity: 0 }], { duration: TURN, easing: ease, fill: 'forwards' })),
        // The old cover is hidden once the turned page covers it.
        done(old.board.animate([{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0, offset: 0.7 }, { opacity: 0 }],
          { duration: TURN, fill: 'forwards' })),
      ]);
      await fade(leaf, 1, 0, 160);
      leaf.remove();
    }
    old.board.remove();
    view.swapped();
    return true;
  }

  async function closeBook({ instant = false } = {}) {
    // A close tap during a page turn closes the book as soon as the page lands.
    if (turning) await turning;
    if (!view.tryClose()) return false;
    const { book, backdrop, panel, board, hinge, text } = current;
    const slotEl = getSlotEl(book.key);
    const to = slotEl && slotEl.dataset.rect ? JSON.parse(slotEl.dataset.rect) : null;

    if (!instant) {
      if (isReducedMotion() || !to) {
        await Promise.all([fade(backdrop, 1, 0), fade(panel, 1, 0), fade(board, 1, 0)]);
      } else {
        const SWING = 520;
        const FLY = 380;
        const opts = (duration, delay = 0, easing = 'ease-in-out') => ({ duration, delay, easing, fill: 'forwards' });
        await Promise.all([
          fade(text, 1, 0, 140),
          fade(panel.querySelector('.ob-close'), 1, 0, 140),
          // The page tucks back under the cover as it comes over, then hides behind it.
          done(panel.animate([
            { opacity: 1, transform: 'none' },
            { opacity: 1, transform: CLOSED_PAGE, offset: 0.55 },
            { opacity: 0, transform: CLOSED_PAGE, offset: 0.85 },
            { opacity: 0, transform: CLOSED_PAGE },
          ], opts(SWING))),
          done(hinge.animate([{ transform: OPEN_HINGE }, { transform: 'rotateY(0deg)' }], opts(SWING, 0, 'cubic-bezier(.5,0,.4,1)'))),
          done(board.animate([{ transform: 'none' }, { transform: rectTransform(to, BOARD) }],
            opts(FLY, SWING, 'cubic-bezier(.5,0,.3,1)'))),
          done(backdrop.animate([{ opacity: 1 }, { opacity: 0 }], opts(320, SWING))),
        ]);
      }
    }
    backdrop.remove();
    panel.remove();
    board.remove();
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
