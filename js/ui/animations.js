// Shared animation helpers (CLAUDE.md: no libraries; transform and opacity only).
// Every helper returns a promise that settles when it finishes or is cancelled, so callers
// can chain steps, and every motion has a fade fallback for Reduced Motion (SPEC 13).

let reduced = false;
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

// The sheet's Reduced Motion setting, or the computer's own reduce-motion preference.
export function setReducedMotion(value) {
  reduced = Boolean(value);
  // CSS-only motion (the owl's blink) reads this class.
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('reduced-motion', reduced);
}
export const isReducedMotion = () => reduced || Boolean(media?.matches);

// Resolves when the animation ends or is cancelled; never rejects.
export const done = (anim) => anim.finished.then(() => anim, () => anim);

export function wiggle(el) {
  if (isReducedMotion()) return fadePulse(el);
  return done(el.animate([
    { transform: 'rotate(0deg)' },
    { transform: 'rotate(-4deg)', offset: 0.2 },
    { transform: 'rotate(3.5deg)', offset: 0.45 },
    { transform: 'rotate(-2deg)', offset: 0.7 },
    { transform: 'rotate(0deg)' },
  ], { duration: 520, easing: 'ease-in-out' }));
}

// The Reduced Motion stand-in for a wiggle: a brief dim and back, no movement.
export function fadePulse(el) {
  return done(el.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 450, easing: 'ease-in-out' }));
}

export function fade(el, from, to, duration = 220) {
  return done(el.animate([{ opacity: from }, { opacity: to }], { duration, easing: 'ease-out', fill: 'forwards' }));
}

// Transform that moves and scales box `to` so it sits exactly over box `from` (both in stage px).
export function rectTransform(from, to) {
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  return `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${sx}, ${sy})`;
}

/**
 * Paper airplane (SPEC 8.10): the card folds away, a plane flies off, a fresh card unfolds.
 * card: the element to fold; plane: an element already placed over the card, hidden.
 * dir: 1 flies right, -1 flies left.
 */
export async function paperAirplane(card, plane, dir = 1) {
  const fold = card.animate([
    { transform: 'none', opacity: 1 },
    { transform: 'scale(0.75, 0.9) rotate(0deg)', opacity: 1, offset: 0.4 },
    { transform: `scale(0.18, 0.5) rotate(${dir * 12}deg)`, opacity: 0 },
  ], { duration: 380, easing: 'ease-in', fill: 'forwards' });

  const flight = plane.animate([
    { transform: 'translate(0, 0) scale(0.25) rotate(0deg)', opacity: 0 },
    { transform: 'translate(0, -10px) scale(1) rotate(0deg)', opacity: 1, offset: 0.22 },
    { transform: `translate(${dir * 90}px, -40px) scale(1) rotate(${dir * -8}deg)`, opacity: 1, offset: 0.45 },
    { transform: `translate(${dir * 330}px, -190px) scale(0.85) rotate(${dir * -18}deg)`, opacity: 1, offset: 0.8 },
    { transform: `translate(${dir * 520}px, -320px) scale(0.7) rotate(${dir * -22}deg)`, opacity: 0 },
  ], { duration: 1150, delay: 260, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });

  await done(fold);
  await done(flight);
  fold.cancel();
  flight.cancel();

  // The fresh card unfolds upwards from the surface it stands on.
  return done(card.animate([
    { transform: 'scaleY(0)', opacity: 0 },
    { transform: 'scaleY(1.06)', opacity: 1, offset: 0.7 },
    { transform: 'scaleY(1)', opacity: 1 },
  ], { duration: 460, easing: 'ease-out' }));
}

// ---------- Arrivals (SPEC 8.4, 8.5): spotlight drop, or slide and bounce ----------

export const ARRIVALS = ['drop', 'slide'];

/**
 * A book arriving in its slot. kind: 'drop' | 'slide' | 'fade'. beam: an element placed over
 * the slot for the spotlight drop (optional). Under Reduced Motion every arrival is a fade.
 */
export function arrive(el, kind, { beam = null, dir = 1 } = {}) {
  if (isReducedMotion() || kind === 'fade') return fade(el, 0, 1, 420);
  if (kind === 'drop') {
    const steps = [done(el.animate([
      { transform: 'translateY(-150px)', opacity: 0, offset: 0 },
      { transform: 'translateY(-150px)', opacity: 0, offset: 0.3 },
      { transform: 'translateY(6px)', opacity: 1, offset: 0.78, easing: 'ease-out' },
      { transform: 'translateY(0)', opacity: 1 },
    ], { duration: 1100, easing: 'ease-in', fill: 'backwards' }))];
    if (beam) {
      steps.push(done(beam.animate([
        { opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 0 },
      ], { duration: 1500, easing: 'ease-in-out', fill: 'forwards' })).then(() => beam.remove()));
    }
    return Promise.all(steps);
  }
  // Slide and bounce: in from the side, a small overshoot, then settle.
  return done(el.animate([
    { transform: `translateX(${dir * 260}px) rotate(${dir * 6}deg)`, opacity: 0 },
    { transform: `translateX(${dir * -14}px) rotate(${dir * -2}deg)`, opacity: 1, offset: 0.65 },
    { transform: `translateX(${dir * 6}px) rotate(${dir * 1}deg)`, offset: 0.82 },
    { transform: 'none', opacity: 1 },
  ], { duration: 820, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'backwards' }));
}

/** A book leaving its slot during Shelf Refresh. */
export function leave(el) {
  if (isReducedMotion()) return fade(el, 1, 0, 300);
  return done(el.animate([
    { transform: 'none', opacity: 1 },
    { transform: 'translateY(-24px) scale(0.94)', opacity: 0 },
  ], { duration: 320, easing: 'ease-in', fill: 'forwards' }));
}

/**
 * Surprise Me (8.8): a spotlight glides over a few slots, then settles on the chosen one.
 * light: the spotlight element (stage-positioned). stops: slot rectangles to visit, last = target.
 */
export function sweep(light, stops) {
  const at = (r) => `translate(${r.x + r.width / 2}px, ${r.y + r.height / 2}px) translate(-50%, -50%)`;
  const frames = stops.map((r, i) => ({ transform: at(r), offset: stops.length > 1 ? i / (stops.length - 1) : 1 }));
  frames[0].opacity = 0;
  if (frames.length > 1) frames[1].opacity = 1;
  frames[frames.length - 1].opacity = 1;
  return done(light.animate(frames, { duration: 380 * stops.length, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' }));
}
